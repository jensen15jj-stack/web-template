/**
 * American Neighbor: the order main categories appear in everywhere on the site
 * (homepage service tiles, Find a provider tiles, category dropdowns and search filters).
 * Categories not listed keep their Console order after these.
 */
export const CATEGORY_ORDER = [
  'repair', // Home Repairs & Handyman
  'mounting', // Mounting & Installation
  'furniture', // Furniture Assembly
  'military-gifts', // Military Gifts & Keepsakes (made to order, request a quote)
  'yard', // Yard Work & Lawn Care
  'moving', // Moving & Packing
  'Cleaning', // Cleaning Service
  'Trades', // Skilled Trades
  'auto', // Auto Services (repairs, maintenance, detailing)
  'pet-care', // Pet Care
  'professional', // Professional Service
  'other', // Other
];

const rank = id => {
  const i = CATEGORY_ORDER.indexOf(id);
  return i === -1 ? CATEGORY_ORDER.length : i;
};

/**
 * Sort items by CATEGORY_ORDER. Stable: unknown items keep their relative order at the end.
 *
 * @param {Array} items
 * @param {Function} getId returns the category id of an item (or null)
 * @returns {Array} new sorted array
 */
export const sortByCategoryOrder = (items = [], getId = item => item?.id) =>
  items
    .map((item, index) => ({ item, index, r: rank(getId(item)) }))
    .sort((a, b) => a.r - b.r || a.index - b.index)
    .map(({ item }) => item);

/**
 * Category id from a tile's search link, e.g. "/s?pub_categoryLevel1=repair" -> "repair".
 *
 * @param {string} href
 * @returns {string|null}
 */
export const categoryIdFromHref = (href = '') => {
  const match = /pub_categoryLevel1=([^&#]+)/.exec(href || '');
  return match ? decodeURIComponent(match[1]) : null;
};

// Fallback when a tile has no category link: match on the visible title.
const ID_BY_NAME = {
  'home repairs & handyman': 'repair',
  'mounting & installation': 'mounting',
  'furniture assembly': 'furniture',
  'military gifts & keepsakes': 'military-gifts',
  'yard work & lawn care': 'yard',
  'moving & packing': 'moving',
  'cleaning service': 'Cleaning',
  'skilled trades': 'Trades',
  'auto services': 'auto',
  'pet care': 'pet-care',
  'professional service': 'professional',
  other: 'other',
};

/**
 * Category id for a category name, e.g. "Pet Care" -> "pet-care".
 *
 * @param {string} name
 * @returns {string|null}
 */
export const categoryIdFromName = (name = '') => ID_BY_NAME[(name || '').trim().toLowerCase()] || null;
