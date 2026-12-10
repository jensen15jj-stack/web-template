/**
 * GET /api/provider-stats/:userId
 *
 * Returns { completedJobs: number | null } for a provider: how many of their bookings and
 * quote jobs reached a completed state. Counting other users' transactions needs the
 * Integration API, which only runs on the server.
 *
 * Needs two environment variables (Render > Environment):
 *   SHARETRIBE_INTEGRATION_CLIENT_ID
 *   SHARETRIBE_INTEGRATION_CLIENT_SECRET
 * Create them in Sharetribe Console > Advanced > Applications > Add new (Integration API).
 * Without them the endpoint answers { completedJobs: null } and the site hides the count.
 *
 * Only the number is returned; no transaction details leave the server.
 */

const AUTH_URL = 'https://flex-api.sharetribe.com/v1/auth/token';
const INTEG_URL = 'https://flex-integ-api.sharetribe.com/v1/integration_api';

// Completed states in default-booking (delivered, reviewed*) and default-negotiation (completed, reviewed*).
const COMPLETED_STATES = [
  'delivered',
  'completed',
  'reviewed-by-customer',
  'reviewed-by-provider',
  'reviewed',
];

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map(); // userId -> { value, expires }
let token = null; // { accessToken, expires }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getToken = async (clientId, clientSecret) => {
  if (token && token.expires > Date.now() + 60 * 1000) {
    return token.accessToken;
  }
  const res = await fetch(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
      scope: 'integ',
    }).toString(),
  });
  if (!res.ok) {
    throw new Error(`Integration API auth failed: ${res.status}`);
  }
  const data = await res.json();
  token = {
    accessToken: data.access_token,
    expires: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return token.accessToken;
};

const countCompletedJobs = async (userId, clientId, clientSecret) => {
  const accessToken = await getToken(clientId, clientSecret);
  const params = new URLSearchParams({
    providerId: userId,
    states: COMPLETED_STATES.join(','),
    perPage: '1',
  });
  const res = await fetch(`${INTEG_URL}/transactions/query?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
  });
  if (res.status === 401) {
    token = null;
  }
  if (!res.ok) {
    throw new Error(`Integration API query failed: ${res.status}`);
  }
  const data = await res.json();
  return data?.meta?.totalItems ?? 0;
};

module.exports = async (req, res) => {
  const { userId } = req.params;
  const clientId = process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
  const clientSecret = process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;

  res.set('Cache-Control', 'public, max-age=300');

  if (!UUID_RE.test(userId || '')) {
    return res.status(400).json({ completedJobs: null });
  }
  if (!clientId || !clientSecret) {
    return res.status(200).json({ completedJobs: null });
  }

  const cached = cache.get(userId);
  if (cached && cached.expires > Date.now()) {
    return res.status(200).json({ completedJobs: cached.value });
  }

  try {
    const value = await countCompletedJobs(userId, clientId, clientSecret);
    cache.set(userId, { value, expires: Date.now() + CACHE_MS });
    return res.status(200).json({ completedJobs: value });
  } catch (e) {
    console.error('provider-stats failed', e.message);
    return res.status(200).json({ completedJobs: null });
  }
};
