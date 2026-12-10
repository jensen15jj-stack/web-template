import React from 'react';
import classNames from 'classnames';

import { FormattedMessage } from '../../../util/reactIntl';
import { ExternalLink } from '../../../components';

import css from './TransactionPanel.module.css';

const formatArea = ({ city, state, postalCode } = {}) =>
  [city, [state, postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ');

const PinIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
  </svg>
);

/**
 * Shows where the job is.
 *
 * Before the provider accepts, the booking only holds the general area (protectedData.serviceArea).
 * When the provider accepts, the booking process copies the customer's full address onto the
 * booking (protectedData.serviceAddress), and this shows it with a map link.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {string} [props.rootClassName]
 * @param {Object} [props.protectedData] transaction protectedData
 * @param {boolean} props.isProvider
 * @returns {JSX.Element|null}
 */
const ServiceAddressMaybe = props => {
  const { className, rootClassName, protectedData, isProvider } = props;
  const { serviceArea, serviceAddress } = protectedData || {};
  if (!serviceArea && !serviceAddress) {
    return null;
  }
  const classes = classNames(rootClassName || css.serviceAddressCard, className);

  if (serviceAddress?.line1) {
    const { line1, line2 } = serviceAddress;
    const street = [line1, line2].filter(Boolean).join(', ');
    const full = `${street}, ${formatArea(serviceAddress)}`;
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
    return (
      <div className={classes}>
        <span className={css.serviceAddressIcon}>
          <PinIcon />
        </span>
        <div className={css.serviceAddressBody}>
          <h3 className={css.serviceAddressLabel}>
            <FormattedMessage id="TransactionPanel.serviceAddressHeading" />
          </h3>
          <ExternalLink className={css.serviceAddressLink} href={mapsHref}>
            {street}
            <br />
            {formatArea(serviceAddress)}
          </ExternalLink>
          <div>
            <ExternalLink className={css.serviceAddressMapCta} href={mapsHref}>
              <FormattedMessage id="TransactionPanel.serviceAddressMapLink" />
            </ExternalLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={classes}>
      <span className={css.serviceAddressIcon}>
        <PinIcon />
      </span>
      <div className={css.serviceAddressBody}>
        <h3 className={css.serviceAddressLabel}>
          <FormattedMessage id="TransactionPanel.serviceAreaHeading" />
        </h3>
        <p className={css.serviceAddressText}>{formatArea(serviceArea)}</p>
        <p className={css.serviceAddressNote}>
          <FormattedMessage
            id={
              isProvider
                ? 'TransactionPanel.serviceAreaNoteProvider'
                : 'TransactionPanel.serviceAreaNoteCustomer'
            }
          />
        </p>
      </div>
    </div>
  );
};

export default ServiceAddressMaybe;
