import React from 'react';

import { useConfiguration } from '../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { formatMoney } from '../../util/currency';
import { richText } from '../../util/richText';
import { getServiceParts } from '../../util/serviceMember';
import {
  WHAT_I_CAN_DO_KEY,
  getCategoryNames,
  getPriceRanges,
  useCompletedJobs,
} from '../../util/providerProfile';
import { cloudinaryVariant, getPastWorkPhotos } from '../../util/pastWork';

import { ReviewRating } from '../../components';

import css from './ProviderHighlights.module.css';

const UNIT_LABEL_IDS = {
  hour: 'ProviderHighlights.unit.hour',
  fixed: 'ProviderHighlights.unit.fixed',
  day: 'ProviderHighlights.unit.day',
  night: 'ProviderHighlights.unit.night',
  other: 'ProviderHighlights.unit.other',
};

/**
 * Provider highlights at the top of a provider's profile: completed jobs, rating, what they can
 * do, typical prices and the categories they offer.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.user profile user entity
 * @param {Object} props.publicData user's public data
 * @param {Array} props.listings user's listings
 * @param {Array} props.reviewsOfProvider reviews from customers
 * @returns {JSX.Element|null}
 */
const ProviderHighlights = props => {
  const config = useConfiguration();
  const intl = useIntl();
  const { user, publicData = {}, listings = [], reviewsOfProvider = [] } = props;
  const { branch, status } = getServiceParts(user, config);
  const pastWork = getPastWorkPhotos(publicData);
  const isProvider =
    listings.length > 0 || !!publicData[WHAT_I_CAN_DO_KEY] || !!branch || pastWork.length > 0;
  const completedJobs = useCompletedJobs(isProvider ? user?.id?.uuid : null);
  if (!isProvider) {
    return null;
  }

  const ratings = reviewsOfProvider
    .map(r => r?.attributes?.rating)
    .filter(r => typeof r === 'number');
  const average = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;

  const whatICanDo = publicData[WHAT_I_CAN_DO_KEY];
  const { ranges, hasQuotes } = getPriceRanges(listings, config.commission);
  const categories = config.categoryConfiguration?.categories || [];
  const categoryNames = [
    ...new Set(
      listings.map(l => getCategoryNames(l?.attributes?.publicData, categories)[0]).filter(Boolean)
    ),
  ];

  const formatRange = ({ min, max }) => {
    const a = formatMoney(intl, min);
    const b = formatMoney(intl, max);
    return min.amount === max.amount ? a : `${a} – ${b}`;
  };

  return (
    <section className={css.root}>
      {branch || status ? (
        <div className={css.service}>
          <span className={css.serviceIcon} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3zm0 5.2 1.4 2.9 3.2.4-2.3 2.2.6 3.2L12 14.4l-2.9 1.5.6-3.2-2.3-2.2 3.2-.4L12 7.2z" />
            </svg>
          </span>
          <div className={css.serviceBody}>
            <p className={css.serviceLabel}>
              <FormattedMessage id="ProviderHighlights.service" />
            </p>
            <ul className={css.serviceTags}>
              {branch ? <li className={css.serviceTagPrimary}>{branch}</li> : null}
              {status ? <li className={css.serviceTag}>{status}</li> : null}
            </ul>
            <p className={css.serviceNote}>
              <FormattedMessage id="ProviderHighlights.serviceNote" />
            </p>
          </div>
        </div>
      ) : null}

      <div className={css.stats}>
        <div className={css.stat}>
          <span className={css.statValue}>
            {typeof completedJobs === 'number' ? completedJobs : '–'}
          </span>
          <span className={css.statLabel}>
            <FormattedMessage
              id="ProviderHighlights.jobsCompleted"
              values={{ count: typeof completedJobs === 'number' ? completedJobs : 0 }}
            />
          </span>
        </div>
        <div className={css.stat}>
          <span className={css.statValue}>
            {average ? average.toFixed(1) : '–'}
            {average ? (
              <ReviewRating
                className={css.stars}
                reviewStarClassName={css.star}
                rating={Math.round(average)}
              />
            ) : null}
          </span>
          <span className={css.statLabel}>
            <FormattedMessage id="ProviderHighlights.reviews" values={{ count: ratings.length }} />
          </span>
        </div>
      </div>

      {whatICanDo ? (
        <div className={css.block}>
          <h2 className={css.blockTitle}>
            <FormattedMessage id="ProviderHighlights.whatICanDo" />
          </h2>
          <p className={css.whatICanDo}>
            {richText(whatICanDo, { linkify: true, longWordMinLength: 20 })}
          </p>
        </div>
      ) : null}

      {pastWork.length > 0 ? (
        <div className={css.block}>
          <h2 className={css.blockTitle}>
            <FormattedMessage id="ProviderHighlights.pastWork" />
          </h2>
          <ul className={css.pastWork}>
            {pastWork.map((p, i) => (
              <li key={p.publicId} className={css.pastWorkItem}>
                <a
                  className={css.pastWorkLink}
                  href={cloudinaryVariant(p.url, 'c_limit,w_1600,h_1600')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    className={css.pastWorkImage}
                    src={cloudinaryVariant(p.url, 'c_fill,w_400,h_400')}
                    alt={intl.formatMessage(
                      { id: 'ProviderHighlights.pastWorkAlt' },
                      { index: i + 1 }
                    )}
                    loading="lazy"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {ranges.length > 0 || hasQuotes ? (
        <div className={css.block}>
          <h2 className={css.blockTitle}>
            <FormattedMessage id="ProviderHighlights.typicalPrices" />
          </h2>
          <ul className={css.prices}>
            {ranges.map(r => (
              <li key={r.unitType} className={css.priceRow}>
                <span className={css.priceValue}>{formatRange(r)}</span>
                <span className={css.priceUnit}>
                  <FormattedMessage id={UNIT_LABEL_IDS[r.unitType] || UNIT_LABEL_IDS.other} />
                </span>
              </li>
            ))}
            {hasQuotes ? (
              <li className={css.priceRow}>
                <span className={css.priceValue}>
                  <FormattedMessage id="ProviderHighlights.quoteValue" />
                </span>
                <span className={css.priceUnit}>
                  <FormattedMessage id="ProviderHighlights.quoteUnit" />
                </span>
              </li>
            ) : null}
          </ul>
          <p className={css.priceNote}>
            <FormattedMessage id="ProviderHighlights.priceNote" />
          </p>
        </div>
      ) : null}

      {categoryNames.length > 0 ? (
        <div className={css.block}>
          <h2 className={css.blockTitle}>
            <FormattedMessage id="ProviderHighlights.services" />
          </h2>
          <ul className={css.chips}>
            {categoryNames.map(name => (
              <li key={name} className={css.chip}>
                {name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
};

export default ProviderHighlights;
