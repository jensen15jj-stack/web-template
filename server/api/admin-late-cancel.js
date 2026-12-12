/**
 * American Neighbor: late cancellation (customer cancels less than 24 hours before the job).
 *
 * Sharetribe can only refund a payment in full, so this operator-only tool:
 *   1. moves the booking to cancelled with transition/operator-cancel-late (frees the calendar,
 *      stops the automatic completion and the provider payout),
 *   2. reverses the whole Stripe transfer to the provider (the provider is not paid), and
 *   3. refunds the customer everything except the service fee they paid.
 *
 * GET  /api/admin/late-cancel/:txId   -> preview (amounts, start time, state)
 * POST /api/admin/late-cancel/:txId   -> do it (safe to retry: every Stripe call is idempotent)
 *
 * Needs (Render > Environment):
 *   ADMIN_USER_IDS                       comma-separated Sharetribe user IDs allowed to use this
 *   STRIPE_SECRET_KEY                    same secret key as in Sharetribe Console > Payments
 *   SHARETRIBE_INTEGRATION_CLIENT_ID/_SECRET
 */
const { getSdk } = require('../api-util/sdk');
const integrationApi = require('../api-util/integrationApi');

const STRIPE_API = 'https://api.stripe.com/v1';
const STRIPE_VERSION = '2019-12-03';
const LATE_TRANSITION = 'transition/operator-cancel-late';
const ACCEPTED_TRANSITIONS = ['transition/accept', 'transition/operator-accept'];
const CUSTOMER_FEE_CODE = 'line-item/customer-commission';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const adminIds = () =>
  (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

const requireAdmin = async (req, res) => {
  try {
    const sdk = getSdk(req, res);
    const response = await sdk.currentUser.show();
    const id = response?.data?.data?.id?.uuid;
    return id && adminIds().includes(id) ? id : null;
  } catch (e) {
    return null;
  }
};

const stripe = async (method, path, params, idempotencyKey, apiVersion = STRIPE_VERSION) => {
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const url = method === 'GET' && body ? `${STRIPE_API}${path}?${body}` : `${STRIPE_API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Stripe-Version': apiVersion,
      ...(method !== 'GET' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    ...(method !== 'GET' && body ? { body } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Stripe ${method} ${path} failed`);
    err.status = res.status;
    throw err;
  }
  return data;
};

const money = m => (m ? { amount: m.amount, currency: m.currency } : null);

const loadTransaction = async txId => {
  const data = await integrationApi.get('/transactions/show', {
    id: txId,
    include: 'booking,listing,customer,provider',
  });
  const tx = data?.data;
  const included = data?.included || [];
  const find = (type, rel) => {
    const id = tx?.relationships?.[rel]?.data?.id;
    return included.find(i => i.type === type && i.id === id);
  };
  const booking = find('booking', 'booking');
  const listing = find('listing', 'listing');
  const customer = find('user', 'customer');
  const provider = find('user', 'provider');
  const attrs = tx?.attributes || {};
  const lineItems = attrs.lineItems || [];
  const feeItem = lineItems.find(li => li.code === CUSTOMER_FEE_CODE && !li.reversal);
  const payin = attrs.payinTotal;
  const fee = feeItem?.lineTotal || null;
  const start = booking?.attributes?.start;
  return {
    id: txId,
    processName: attrs.processName,
    lastTransition: attrs.lastTransition,
    metadata: attrs.metadata || {},
    stripePaymentIntentId:
      attrs.protectedData?.stripePaymentIntents?.default?.stripePaymentIntentId || null,
    listingTitle: listing?.attributes?.title || '',
    customerId: customer?.id || null,
    providerId: provider?.id || null,
    customerName: customer?.attributes?.profile?.displayName || '',
    providerName: provider?.attributes?.profile?.displayName || '',
    bookingStart: start,
    bookingEnd: booking?.attributes?.end,
    hoursUntilStart: start ? (new Date(start).getTime() - Date.now()) / 36e5 : null,
    payin: money(payin),
    fee: money(fee),
    refund: payin && fee ? { amount: payin.amount - fee.amount, currency: payin.currency } : null,
  };
};

// Sharetribe saves the PaymentIntent ID on the transaction; read it directly. Stripe's search
// API is only a fallback: it needs API version 2020-08-27+ and lags about a minute behind.
const findPaymentIntent = async (txId, paymentIntentId) => {
  if (paymentIntentId) {
    const pi = await stripe('GET', `/payment_intents/${paymentIntentId}`);
    if (pi?.status === 'succeeded') {
      return pi;
    }
  }
  const result = await stripe(
    'GET',
    '/payment_intents/search',
    { query: `metadata['sharetribe-transaction-id']:'${txId}'` },
    null,
    '2020-08-27'
  );
  return (result?.data || []).find(pi => pi.status === 'succeeded') || null;
};

const preview = async txId => {
  const tx = await loadTransaction(txId);
  const alreadyDone = tx.lastTransition === LATE_TRANSITION;
  const canCancel = ACCEPTED_TRANSITIONS.includes(tx.lastTransition) || alreadyDone;
  return {
    ...tx,
    alreadyDone,
    canCancel,
    isWithin24h: tx.hoursUntilStart !== null && tx.hoursUntilStart < 24,
    reason: canCancel
      ? null
      : 'Only accepted (paid) bookings can be late-cancelled here. Use Console for others.',
  };
};

const execute = async (txId, adminId, extraMetadata = {}) => {
  const tx = await preview(txId);
  if (!tx.canCancel) {
    const err = new Error(tx.reason);
    err.status = 409;
    throw err;
  }
  if (tx.processName !== 'default-booking' || !tx.payin || !tx.fee || !tx.refund) {
    const err = new Error('Could not read the booking amounts.');
    err.status = 409;
    throw err;
  }

  // 1. Sharetribe: cancel without refunding (we refund part of it in Stripe below).
  if (!tx.alreadyDone) {
    await integrationApi.post('/transactions/transition', {
      id: txId,
      transition: LATE_TRANSITION,
      params: {},
    });
  }

  if (Object.keys(extraMetadata).length > 0) {
    await integrationApi.post('/transactions/update_metadata', {
      id: txId,
      metadata: extraMetadata,
    });
  }

  // 2. Stripe: find the payment, reverse the provider transfer in full, refund the customer.
  // If anything here fails, the booking is already cancelled: the error is marked
  // refund-pending so it can be finished from /admin/late-cancel (every call is idempotent).
  try {
    return await refundInStripe(tx, txId, adminId, extraMetadata);
  } catch (e) {
    e.code = 'refund-pending';
    e.status = 502;
    throw e;
  }
};

const refundInStripe = async (tx, txId, adminId, extraMetadata) => {
  const pi = await findPaymentIntent(txId, tx.stripePaymentIntentId);
  if (!pi) {
    const err = new Error(
      'Booking cancelled, but no Stripe payment was found yet. Retry in a minute.'
    );
    err.status = 502;
    throw err;
  }
  if (pi.amount !== tx.payin.amount) {
    const err = new Error(
      `Stripe amount (${pi.amount}) does not match the booking (${tx.payin.amount}). Nothing refunded.`
    );
    err.status = 409;
    throw err;
  }
  const charge = pi.charges?.data?.[0];
  const transferId = charge?.transfer;
  if (transferId) {
    const transfer = await stripe('GET', `/transfers/${transferId}`);
    const remaining = transfer.amount - (transfer.amount_reversed || 0);
    if (remaining > 0) {
      await stripe(
        'POST',
        `/transfers/${transferId}/reversals`,
        { amount: String(remaining), refund_application_fee: 'true' },
        `an-late-cancel-reversal-${txId}`
      );
    }
  }
  const refund = await stripe(
    'POST',
    '/refunds',
    {
      payment_intent: pi.id,
      amount: String(tx.refund.amount),
      'metadata[reason]': 'late-cancellation',
      'metadata[sharetribe-transaction-id]': txId,
    },
    `an-late-cancel-refund-${txId}`
  );

  // 3. Record what happened on the transaction (visible in Console > Transactions > Metadata).
  await integrationApi.post('/transactions/update_metadata', {
    id: txId,
    metadata: {
      lateCancellation: {
        at: new Date().toISOString(),
        by: adminId,
        feeKeptCents: tx.fee.amount,
        refundedCents: tx.refund.amount,
        currency: tx.payin.currency,
        stripeRefundId: refund.id,
      },
      ...extraMetadata,
    },
  });

  return { ...tx, alreadyDone: true, stripeRefundId: refund.id };
};

const handler = async (req, res) => {
  const { txId } = req.params;
  if (!UUID_RE.test(txId || '')) {
    return res.status(400).json({ error: 'Invalid transaction ID.' });
  }
  if (!process.env.STRIPE_SECRET_KEY || !integrationApi.isConfigured()) {
    return res.status(503).json({ error: 'Late cancellation is not configured on the server.' });
  }
  const adminId = await requireAdmin(req, res);
  if (!adminId) {
    return res.status(403).json({ error: 'Not allowed.' });
  }
  try {
    const result = req.method === 'POST' ? await execute(txId, adminId) : await preview(txId);
    return res.status(200).json(result);
  } catch (e) {
    console.error('late-cancel failed', txId, e.message);
    return res.status(e.status && e.status < 600 ? e.status : 500).json({ error: e.message });
  }
};

module.exports = handler;
// Shared with server/api/cancel-booking.js (self-serve cancellations).
module.exports.loadTransaction = loadTransaction;
module.exports.executeLateCancel = execute;
module.exports.ACCEPTED_TRANSITIONS = ACCEPTED_TRANSITIONS;
