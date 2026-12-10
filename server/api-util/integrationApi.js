/**
 * Minimal Integration API client (server only). Uses client credentials from
 * SHARETRIBE_INTEGRATION_CLIENT_ID / SHARETRIBE_INTEGRATION_CLIENT_SECRET.
 */
const AUTH_URL = 'https://flex-api.sharetribe.com/v1/auth/token';
const INTEG_URL = 'https://flex-integ-api.sharetribe.com/v1/integration_api';

let token = null; // { accessToken, expires }

const credentials = () => ({
  clientId: process.env.SHARETRIBE_INTEGRATION_CLIENT_ID,
  clientSecret: process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET,
});

const isConfigured = () => {
  const { clientId, clientSecret } = credentials();
  return !!(clientId && clientSecret);
};

const getToken = async () => {
  if (token && token.expires > Date.now() + 60 * 1000) {
    return token.accessToken;
  }
  const { clientId, clientSecret } = credentials();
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

const request = async (method, path, { query, body } = {}) => {
  const accessToken = await getToken();
  const qs = query ? `?${new URLSearchParams(query).toString()}` : '';
  const res = await fetch(`${INTEG_URL}${path}${qs}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (res.status === 401) {
    token = null;
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(`Integration API ${method} ${path} failed: ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
};

module.exports = {
  isConfigured,
  get: (path, query) => request('GET', path, { query }),
  post: (path, body, query) => request('POST', path, { body, query }),
};
