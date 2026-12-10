import React from 'react';
import classNames from 'classnames';

import { useConfiguration } from '../../context/configurationContext';
import { getCategoryNames } from '../../util/providerProfile';

import css from './ListingPage.module.css';

/**
 * Category breadcrumb for a listing, e.g. "Pet Care › Dog walking", shown above the title.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {Object} props.publicData listing publicData
 * @returns {JSX.Element|null}
 */
const ListingCategory = props => {
  const config = useConfiguration();
  const { className, publicData } = props;
  const names = getCategoryNames(publicData, config.categoryConfiguration?.categories);
  if (names.length === 0) {
    return null;
  }
  return (
    <p className={classNames(css.listingCategory, className)}>
      {names.map((name, i) => (
        <span key={name} className={i === 0 ? css.listingCategoryMain : css.listingCategorySub}>
          {i > 0 ? (
            <span className={css.listingCategorySep} aria-hidden="true">
              ›
            </span>
          ) : null}
          {name}
        </span>
      ))}
    </p>
  );
};

export default ListingCategory;
