/**
 * American Neighbor: self-serve cancellation for calendar bookings (default-booking).
 *
 *   GET  /api/bookings/:txId/cancel   -> what would happen if the signed-in user cancels now
 *   POST /api/bookings/:txId/cancel   -> cancel. Body: { reason, note? }
 *
 * The rules follow Terms of Service section 6:
 *   - Customer, before the provider accepts  -> request withdrawn, card hold released
 *                                               (transition/operator-decline)
 *   - Customer, 24+ hours before the start   -> full refund incl. service fee (transition/cancel)
 *   - Customer, less than 24 hours before    -> Provider Rate refunded, service fee kept, provider
 *                                               not paid (same engine as /admin/late-cancel)
 *   - Provider, after accepting              -> full refund to the customer (transition/cancel);
 *                                               counted as a strike (metadata cancellation.by)
 *   - After the start time                   -> not here; contact hello@ (no-show review)
 *
 * The person's own Marketplace API session proves who they are; the cancel itself runs as the
 * operator through the Integration API, so no change to the transaction process is needed.
 *
 * The reason is private to American Neighbor: it is saved in the canceller's privateData
 * (cancellationLog), which the other party cannot read. The other party gets a short chat message
 * ("I've cancelled this booking."), which also emails them.
 */
const sharetribeSdk = require('sharetribe-flex-sdk');
const { getSdk } = require('../api-util/sdk');
const integrationApi = require('../api-util/integrationApi');
const {
  loadTransaction,
  executeLateCancel,
  ACCEPTED_TRANSITIONS,
} = require('./admin-late-cancel');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PENDING_TRANSITIONS = ['transition/confirm-payment'];
const LATE_HOURS = 24;
const NOTE_MAX = 500;
const LOG_MAX = 50;

const REASONS = {
  customer: [
    'schedule-changed',
    'found-someone-else',
    'no-longer-needed',
    'emergency',
    'price',
    'other',
  ],
  provider: [
    'schedule-conflict',
    'emergency',
    'cannot-do-job',
    'customer-asked',
    'safety-concern',
    'other',
  ],
};

const fail = (status, message, code) => {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
};

// Work out what a cancel by this person would do right now.
const planFor = (tx, userId) => {
  const role =
    tx.customerId === userId ? 'customer' : tx.providerId === userId ? 'provider' : null;
  if (!role) {
    throw fail(403, 'Only the customer or provider of this booking can cancel it.', 'not-party');
  }
  if (tx.processName !== 'default-booking') {
    return { role, allowed: false, code: 'unsupported-process' };
  }

  const isPending = PENDING_TRANSITIONS.includes(tx.lastTransition);
  const isAccepted = ACCEPTED_TRANSITIONS.includes(tx.lastTransition);
  const hours = tx.hoursUntilStart;
  const started = hours !== null && hours <= 0;

  if (isPending) {
    if (role === 'provider') {
      // Providers decline a request with the existing Decline button.
      return { role, allowed: false, code: 'use-decline' };
    }
    return { role, allowed: true, policy: 'withdraw', hoursUntilStart: hours };
  }
  if (!isAccepted) {
    return { role, allowed: false, code: 'not-cancellable' };
  }
  if (started) {
    return { role, allowed: false, code: 'already-started' };
  }
  if (role === 'provider') {
    return { role, allowed: true, policy: 'provider', hoursUntilStart: hours, refund: tx.payin };
  }
  if (hours >= LATE_HOURS) {
    return { role, allowed: true, policy: 'full', hoursUntilStart: hours, refund: tx.payin };
  }
  return {
    role,
    allowed: true,
    policy: 'late',
    hoursUntilStart: hours,
    refund: tx.refund,
    feeKept: tx.fee,
  };
};

const currentUserId = async (req, res) => {
  const sdk = getSdk(req, res);
  const response = await sdk.currentUser.show();
  const id = response?.data?.data?.id?.uuid;
  if (!id) {
    throw fail(401, 'Please log in.', 'not-logged-in');
  }
  return { sdk, userId: id };
};

// Keep the reason where only American Neighbor (and the person who wrote it) can read it.
const logReason = async (userId, entry) => {
  try {
    const show = await integrationApi.get('/users/show', { id: userId });
    const privateData = show?.data?.attributes?.profile?.privateData || {};
    const log = Array.isArray(privateData.cancellationLog) ? privateData.cancellationLog : [];
    await integrationApi.post('/users/update_profile', {
      id: userId,
      privateData: { cancellationLog: [...log, entry].slice(-LOG_MAX) },
    });
  } catch (e) {
    console.error('cancel-booking: could not save reason', userId, e.message);
  }
};

const notifyOtherParty = async (sdk, txId) => {
  try {
    await sdk.messages.send({
      transactionId: new sharetribeSdk.types.UUID(txId),
      content: "I've cancelled this booking.",
    });
  } catch (e) {
    console.error('cancel-booking: could not send message', txId, e.message);
  }
};

const execute = async ({ sdk, userId, txId, reason, note }) => {
  const tx = await loadTransaction(txId);
  const plan = planFor(tx, userId);
  if (!plan.allowed) {
    throw fail(409, 'This booking cannot be cancelled here.', plan.code);
  }
  if (!REASONS[plan.role].includes(reason)) {
    throw fail(400, 'Please choose a reason.', 'missing-reason');
  }
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, NOTE_MAX) : '';
  const at = new Date().toISOString();
  // No reason here: transaction metadata is readable by both parties.
  const cancellation = { by: plan.role, at, policy: plan.policy };

  let refundPending = false;
  if (plan.policy === 'late') {
    try {
      await executeLateCancel(txId, userId, { cancellation });
    } catch (e) {
      // The booking is cancelled; only the Stripe refund failed. Finish it from
      // /admin/late-cancel (safe to retry). Don't tell the customer it wasn't cancelled.
      if (e.code !== 'refund-pending') throw e;
      refundPending = true;
      console.error('cancel-booking: late refund pending', txId, e.message);
    }
  } else {
    const transition =
      plan.policy === 'withdraw' ? 'transition/operator-decline' : 'transition/cancel';
    await integrationApi.post('/transactions/transition', { id: txId, transition, params: {} });
    await integrationApi.post('/transactions/update_metadata', {
      id: txId,
      metadata: { cancellation },
    });
  }

  await logReason(userId, { txId, at, role: plan.role, policy: plan.policy, reason, note: cleanNote });
  await notifyOtherParty(sdk, txId);
  return { ...plan, done: true, refundPending };
};

module.exports = async (req, res) => {
  const { txId } = req.params;
  if (!UUID_RE.test(txId || '')) {
    return res.status(400).json({ error: 'Invalid booking ID.' });
  }
  if (!integrationApi.isConfigured() || !process.env.STRIPE_SECRET_KEY) {
    return res.status(503).json({ error: 'Cancelling online is not available right now.' });
  }
  try {
    const { sdk, userId } = await currentUserId(req, res);
    if (req.method === 'POST') {
      const { reason, note } = req.body || {};
      const result = await execute({ sdk, userId, txId, reason, note });
      return res.status(200).json(result);
    }
    const tx = await loadTransaction(txId);
    return res.status(200).json(planFor(tx, userId));
  } catch (e) {
    const status = e.status && e.status < 600 ? e.status : 500;
    if (status >= 500) {
      console.error('cancel-booking failed', txId, e.message);
    }
    return res.status(status).json({ error: e.message, code: e.code || null });
  }
};

module.exports.REASONS = REASONS;
module.exports.planFor = planFor;
