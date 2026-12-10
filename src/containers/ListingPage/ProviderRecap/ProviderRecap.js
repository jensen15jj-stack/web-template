import React from 'react';
import classNames from 'classnames';

import { useConfiguration } from '../../../context/configurationContext';
import { FormattedMessage } from '../../../util/reactIntl';
import { getServiceLine } from '../../../util/serviceMember';
import { userDisplayNameAsString } from '../../../util/data';
import { useCompletedJobs } from '../../../util/providerProfile';

import { AvatarMedium, NamedLink, ReviewRating } from '../../../components';

import css from './ProviderRecap.module.css';

const MAX_SNIPPETS = 2;
const SNIPPET_LENGTH = 140;

const truncate = text => {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > SNIPPET_LENGTH ? `${clean.slice(0, SNIPPET_LENGTH).trim()}…` : clean;
};

/**
 * Short recap of the provider and their reviews, shown near the top of the listing page:
 * under the booking/quote panel on desktop, under the title on mobile.
 *
 * Uses the reviews already loaded for this listing (newest first) and the provider's branch and
 * service status from their public profile.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {Object} props.author listing author (user entity)
 * @param {Array<Object>} [props.reviews] reviews for this listing
 * @param {Object} props.listingLinkParams params for the current listing page route
 * @param {string} props.listingRouteName 'ListingPage' or 'ListingPageVariant'
 * @returns {JSX.Element|null}
 */
const ProviderRecap = props => {
  const config = useConfiguration();
  const { className, author, reviews = [], listingLinkParams, listingRouteName } = props;
  const completedJobs = useCompletedJobs(author?.id?.uuid);
  if (!author?.id) {
    return null;
  }

  const name = userDisplayNameAsString(author, '');
  const serviceLine = getServiceLine(author, config);
  const ratings = reviews.map(r => r?.attributes?.rating).filter(r => typeof r === 'number');
  const reviewCount = ratings.length;
  const average = reviewCount > 0 ? ratings.reduce((a, b) => a + b, 0) / reviewCount : null;
  const averageRounded = average ? Math.round(average) : null;
  const snippets = reviews
    .filter(r => r?.attributes?.content)
    .slice(0, MAX_SNIPPETS)
    .map(r => ({
      id: r.id?.uuid,
      rating: r.attributes.rating,
      text: truncate(r.attributes.content),
      reviewer: userDisplayNameAsString(r.author, ''),
    }));

  return (
    <section className={classNames(css.root, className)}>
      <div className={css.header}>
        <AvatarMedium className={css.avatar} user={author} disableProfileLink />
        <div className={css.identity}>
          <p className={css.eyebrow}>
            <FormattedMessage id="ProviderRecap.eyebrow" />
          </p>
          <p className={css.name}>{name}</p>
          {serviceLine ? <p className={css.serviceLine}>{serviceLine}</p> : null}
          {typeof completedJobs === 'number' && completedJobs > 0 ? (
            <p className={css.jobs}>
              <FormattedMessage
                id="ProviderRecap.jobsCompleted"
                values={{ count: completedJobs }}
              />
            </p>
          ) : null}
        </div>
      </div>

      <div className={css.ratingRow}>
        {reviewCount > 0 ? (
          <>
            <ReviewRating
              className={css.stars}
              reviewStarClassName={css.star}
              rating={averageRounded}
            />
            <span className={css.ratingText}>
              <FormattedMessage
                id="ProviderRecap.rating"
                values={{ average: average.toFixed(1), count: reviewCount }}
              />
            </span>
          </>
        ) : (
          <span className={css.noReviews}>
            <FormattedMessage id="ProviderRecap.noReviews" />
          </span>
        )}
      </div>

      {snippets.length > 0 ? (
        <ul className={css.snippets}>
          {snippets.map(s => (
            <li key={s.id} className={css.snippet}>
              <p className={css.snippetText}>“{s.text}”</p>
              {s.reviewer ? <p className={css.snippetAuthor}>{s.reviewer}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className={css.links}>
        {reviewCount > 0 ? (
          <NamedLink
            className={css.link}
            name={listingRouteName}
            params={listingLinkParams}
            to={{ hash: '#reviews' }}
          >
            <FormattedMessage id="ProviderRecap.seeAllReviews" values={{ count: reviewCount }} />
          </NamedLink>
        ) : null}
        <NamedLink className={css.link} name="ProfilePage" params={{ id: author.id.uuid }}>
          <FormattedMessage id="ProviderRecap.viewProfile" />
        </NamedLink>
      </div>
    </section>
  );
};

export default ProviderRecap;
