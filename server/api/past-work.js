/**
 * Past-work photos for provider profiles, stored in Cloudinary.
 *
 *   GET  /api/past-work/status  -> { enabled } (are the Cloudinary variables set?)
 *   POST /api/past-work/sign    -> signature so the browser can upload one photo straight to
 *                                  Cloudinary, into this provider's own folder
 *   POST /api/past-work/delete  -> { publicId } removes a photo from Cloudinary (own folder only)
 *
 * The photo list itself is saved in the user's profile publicData.pastWorkPhotos
 * ([{ publicId, url, width, height }]) by the browser with the Marketplace SDK.
 *
 * Needs three environment variables (Render > Environment):
 *   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 * The API secret never leaves the server. Without the variables both endpoints answer 503 and
 * the profile settings page hides the photo section.
 */

const crypto = require('crypto');
const { getSdk } = require('../api-util/sdk');

const ROOT_FOLDER = 'american-neighbor/past-work';
const PROVIDER_USER_TYPE = 'provider';

const config = () => ({
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
});

const isConfigured = () => {
  const { cloudName, apiKey, apiSecret } = config();
  return !!(cloudName && apiKey && apiSecret);
};

// Cloudinary signature: params sorted by key, joined as k=v&k=v, then the API secret, SHA-1.
const sign = params => {
  const toSign = Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== '')
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(toSign + config().apiSecret)
    .digest('hex');
};

const currentProvider = async (req, res) => {
  const sdk = getSdk(req, res);
  const response = await sdk.currentUser.show();
  const user = response?.data?.data;
  const userType = user?.attributes?.profile?.publicData?.userType;
  if (!user || userType !== PROVIDER_USER_TYPE) {
    return null;
  }
  return user.id.uuid;
};

const folderFor = userId => `${ROOT_FOLDER}/${userId}`;

const handleSign = async (req, res) => {
  const userId = await currentProvider(req, res);
  if (!userId) {
    return res.status(403).json({ error: 'Only signed-in providers can add past-work photos.' });
  }
  const { cloudName, apiKey } = config();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = folderFor(userId);
  const signature = sign({ folder, timestamp });
  return res.status(200).json({ cloudName, apiKey, timestamp, folder, signature });
};

const handleDelete = async (req, res) => {
  const userId = await currentProvider(req, res);
  if (!userId) {
    return res.status(403).json({ error: 'Only signed-in providers can remove past-work photos.' });
  }
  const publicId = req.body?.publicId;
  if (typeof publicId !== 'string' || !publicId.startsWith(`${folderFor(userId)}/`)) {
    return res.status(400).json({ error: 'That photo does not belong to you.' });
  }

  const { cloudName, apiKey } = config();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp };
  const form = new URLSearchParams({
    ...params,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature: sign(params),
  });
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return res.status(502).json({ error: data?.error?.message || 'Cloudinary delete failed.' });
  }
  // "not found" is fine: the photo is gone either way.
  return res.status(200).json({ result: data.result || 'ok' });
};

module.exports = action => async (req, res) => {
  if (action === 'status') {
    return res.status(200).json({ enabled: isConfigured() });
  }
  if (!isConfigured()) {
    return res.status(503).json({ error: 'Photo uploads are not set up yet.' });
  }
  try {
    if (action === 'sign') {
      return await handleSign(req, res);
    }
    if (action === 'delete') {
      return await handleDelete(req, res);
    }
    return res.status(404).end();
  } catch (e) {
    const status = e?.status === 401 ? 401 : 500;
    console.error('past-work failed', e?.message);
    return res.status(status).json({ error: status === 401 ? 'Please log in.' : 'Something went wrong.' });
  }
};

module.exports.isConfigured = isConfigured;
