/**
 * American Neighbor: helpers for the provider highlights shown on profiles and listings.
 */
import { useEffect, useState } from 'react';
import { fetchProviderStats } from './api';
import { getAllInPrice } from './allInPrice';
import { isBookingProcessAlias, isNegotiationProcessAlias } from '../transactions/transaction';

/** Public user field holding the provider's "What I can do" text (Console > Users > User fields). */
export const WHAT_I_CAN_DO_KEY = 'whatICanDo';

/**
 * Category names for a listing, e.g. ['Pet Care', 'Dog walking'].
 * @param {Object} publicData listing publicData (categoryLevel1..3)
 * @param {Array} categories config.categoryConfiguration.categories
 * @returns {Array<string>}
 */
export const getCategoryNames = (publicData, categories) => {
  const names = [];
  let level = categories || [];
  for (let i = 1; i <= 3; i++) {
    const id = publicData?.[`categoryLevel${i}`];
    if (!id) break;
    const cat = level.find(c => c.id === id);
    if (!cat) break;
    names.push(cat.name);
    level = cat.subcategories || [];
  }
  return names;
};

/**
 * Typical all-in price ranges across a provider's listings, grouped by how they charge.
 * @param {Array} listings provider's listings
 * @param {Object} commission config.commission
 * @returns {{ ranges: Array<{unitType, min: Money, max: Money}>, hasQuotes: boolean }}
 */
export const getPriceRanges = (listings, commission) => {
  const byUnit = {};
  let hasQuotes = false;
  (listings || []).forEach(l => {
    const { price, publicData } = l?.attributes || {};
    const { transactionProcessAlias, unitType } = publicData || {};
    if (isNegotiationProcessAlias(transactionProcessAlias)) {
      hasQuotes = true;
      return;
    }
    if (!price || !isBookingProcessAlias(transactionProcessAlias)) {
      return;
    }
    const allIn = getAllInPrice(price, commission);
    const key = unitType || 'other';
    const cur = byUnit[key];
    byUnit[key] = cur
      ? {
          unitType: key,
          min: allIn.amount < cur.min.amount ? allIn : cur.min,
          max: allIn.amount > cur.max.amount ? allIn : cur.max,
        }
      : { unitType: key, min: allIn, max: allIn };
  });
  const order = ['hour', 'fixed', 'day', 'night', 'other'];
  const ranges = Object.values(byUnit).sort(
    (a, b) => order.indexOf(a.unitType) - order.indexOf(b.unitType)
  );
  return { ranges, hasQuotes };
};

/**
 * Completed job count from /api/provider-stats. Loads in the browser only.
 * @param {string} userId
 * @returns {number|null} null while loading or when the count isn't available
 */
export const useCompletedJobs = userId => {
  const [count, setCount] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!userId || typeof window === 'undefined') return undefined;
    fetchProviderStats(userId)
      .then(data => {
        if (!cancelled && typeof data?.completedJobs === 'number') {
          setCount(data.completedJobs);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);
  return count;
};
