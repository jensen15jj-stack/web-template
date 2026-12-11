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

const integrationApi = require('../api-util/integrationApi');

// Completed states in default-booking (delivered, reviewed*) and default-negotiation (completed, reviewed*).
// The Integration API wants full state names, e.g. "state/delivered".
const COMPLETED_STATES = [
  'state/delivered',
  'state/completed',
  'state/reviewed-by-customer',
  'state/reviewed-by-provider',
  'state/reviewed',
];

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map(); // userId -> { value, expires }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const countCompletedJobs = async userId => {
  const data = await integrationApi.get('/transactions/query', {
    providerId: userId,
    states: COMPLETED_STATES.join(','),
    perPage: '1',
  });
  return data?.meta?.totalItems ?? 0;
};

module.exports = async (req, res) => {
  const { userId } = req.params;

  res.set('Cache-Control', 'public, max-age=300');

  if (!UUID_RE.test(userId || '')) {
    return res.status(400).json({ completedJobs: null });
  }
  if (!integrationApi.isConfigured()) {
    return res.status(200).json({ completedJobs: null });
  }

  const cached = cache.get(userId);
  if (cached && cached.expires > Date.now()) {
    return res.status(200).json({ completedJobs: cached.value });
  }

  try {
    const value = await countCompletedJobs(userId);
    cache.set(userId, { value, expires: Date.now() + CACHE_MS });
    return res.status(200).json({ completedJobs: value });
  } catch (e) {
    console.error('provider-stats failed', e.message);
    return res.status(200).json({ completedJobs: null });
  }
};
