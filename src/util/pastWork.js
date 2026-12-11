/**
 * American Neighbor: past-work photos on provider profiles.
 * Photos live in Cloudinary; the list is saved in the user's publicData.pastWorkPhotos.
 */

/** publicData key holding [{ publicId, url, width, height }]. */
export const PAST_WORK_KEY = 'pastWorkPhotos';

/** Most photos a provider can show. */
export const PAST_WORK_MAX = 8;

/** Largest file accepted, in bytes (10 MB, the Cloudinary free plan's image limit). */
export const PAST_WORK_MAX_BYTES = 10 * 1024 * 1024;

const isPhoto = p =>
  p && typeof p.url === 'string' && /^https:\/\/res\.cloudinary\.com\//.test(p.url);

/**
 * The provider's past-work photos, ignoring anything malformed.
 * @param {Object} publicData user publicData
 * @returns {Array<{publicId: string, url: string, width?: number, height?: number}>}
 */
export const getPastWorkPhotos = publicData => {
  const list = publicData?.[PAST_WORK_KEY];
  return Array.isArray(list) ? list.filter(isPhoto).slice(0, PAST_WORK_MAX) : [];
};

/**
 * A resized copy of a Cloudinary photo, e.g. a square thumbnail.
 * @param {string} url Cloudinary secure_url
 * @param {string} transformation e.g. 'c_fill,w_400,h_400'
 * @returns {string}
 */
export const cloudinaryVariant = (url, transformation) =>
  url.replace('/image/upload/', `/image/upload/${transformation},f_auto,q_auto/`);
