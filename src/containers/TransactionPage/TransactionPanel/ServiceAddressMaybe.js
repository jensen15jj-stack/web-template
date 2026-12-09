import React from 'react';
import classNames from 'classnames';

import { FormattedMessage } from '../../../util/reactIntl';
import { ExternalLink, Heading } from '../../../components';

import css from './TransactionPanel.module.css';

const formatArea = ({ city, state, postalCode } = {}) =>
  [city, [state, postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ');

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
  const classes = classNames(rootClassName || css.bookingLocationContainer, className);

  if (serviceAddress?.line1) {
    const { line1, line2 } = serviceAddress;
    const street = [line1, line2].filter(Boolean).join(', ');
    const full = `${street}, ${formatArea(serviceAddress)}`;
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
    return (
      <div className={classes}>
        <Heading as="h3" rootClassName={css.sectionHeading}>
          <FormattedMessage id="TransactionPanel.serviceAddressHeading" />
        </Heading>
        <div className={css.bookingLocationContent}>
          <ExternalLink className={css.bookingLocationAddress} href={mapsHref}>
            {street}
            <br />
            {formatArea(serviceAddress)}
          </ExternalLink>
        </div>
      </div>
    );
  }

  return (
    <div className={classes}>
      <Heading as="h3" rootClassName={css.sectionHeading}>
        <FormattedMessage id="TransactionPanel.serviceAreaHeading" />
      </Heading>
      <div className={css.bookingLocationContent}>
        <p className={css.bookingLocationAddress}>{formatArea(serviceArea)}</p>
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
