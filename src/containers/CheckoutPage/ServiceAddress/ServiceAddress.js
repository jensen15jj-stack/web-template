import React from 'react';
import classNames from 'classnames';

import { FormattedMessage, intlShape } from '../../../util/reactIntl';
import * as validators from '../../../util/validators';

import { FieldTextInput, Heading } from '../../../components';

import css from './ServiceAddress.module.css';

/**
 * Service address fields on the booking checkout.
 *
 * The provider sees only the town, state and ZIP while the request is pending.
 * The street address is revealed to the provider when they accept the booking.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.rootClassName]
 * @param {string} [props.className]
 * @param {intlShape} props.intl
 * @param {boolean} [props.disabled]
 * @param {string} props.fieldId
 * @returns {JSX.Element}
 */
const ServiceAddress = props => {
  const { rootClassName, className, intl, disabled, fieldId } = props;
  const classes = classNames(rootClassName || css.root, className);
  const required = id => validators.required(intl.formatMessage({ id }));

  return (
    <div className={classes}>
      <Heading as="h3" rootClassName={css.heading}>
        <FormattedMessage id="ServiceAddress.title" />
      </Heading>
      <p className={css.info}>
        <FormattedMessage id="ServiceAddress.info" />
      </p>
      <FieldTextInput
        id={`${fieldId}.serviceAddressLine1`}
        name="serviceAddressLine1"
        disabled={disabled}
        className={css.fieldFullWidth}
        type="text"
        autoComplete="street-address"
        label={intl.formatMessage({ id: 'ServiceAddress.line1Label' })}
        placeholder={intl.formatMessage({ id: 'ServiceAddress.line1Placeholder' })}
        validate={required('ServiceAddress.line1Required')}
      />
      <FieldTextInput
        id={`${fieldId}.serviceAddressLine2`}
        name="serviceAddressLine2"
        disabled={disabled}
        className={css.fieldFullWidth}
        type="text"
        autoComplete="address-line2"
        label={intl.formatMessage({ id: 'ServiceAddress.line2Label' })}
        placeholder={intl.formatMessage({ id: 'ServiceAddress.line2Placeholder' })}
      />
      <div className={css.formRow}>
        <FieldTextInput
          id={`${fieldId}.serviceCity`}
          name="serviceCity"
          disabled={disabled}
          className={css.field}
          type="text"
          autoComplete="address-level2"
          label={intl.formatMessage({ id: 'ServiceAddress.cityLabel' })}
          placeholder={intl.formatMessage({ id: 'ServiceAddress.cityPlaceholder' })}
          validate={required('ServiceAddress.cityRequired')}
        />
        <FieldTextInput
          id={`${fieldId}.serviceState`}
          name="serviceState"
          disabled={disabled}
          className={css.fieldShort}
          type="text"
          autoComplete="address-level1"
          label={intl.formatMessage({ id: 'ServiceAddress.stateLabel' })}
          validate={required('ServiceAddress.stateRequired')}
        />
        <FieldTextInput
          id={`${fieldId}.servicePostalCode`}
          name="servicePostalCode"
          disabled={disabled}
          className={css.fieldShort}
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          label={intl.formatMessage({ id: 'ServiceAddress.postalCodeLabel' })}
          placeholder="27530"
          validate={required('ServiceAddress.postalCodeRequired')}
        />
      </div>
    </div>
  );
};

/**
 * Build the two address objects from checkout form values.
 *
 * @param {Object} formValues values from the checkout form
 * @returns {{ serviceArea: Object, serviceAddress: Object } | null} null when no address entered
 */
export const getServiceAddressData = formValues => {
  const {
    serviceAddressLine1,
    serviceAddressLine2,
    serviceCity,
    serviceState,
    servicePostalCode,
  } = formValues || {};
  if (!serviceAddressLine1 || !serviceCity || !servicePostalCode) {
    return null;
  }
  const trim = v => (typeof v === 'string' ? v.trim() : v);
  const serviceArea = {
    city: trim(serviceCity),
    state: trim(serviceState) || 'NC',
    postalCode: trim(servicePostalCode),
  };
  const serviceAddress = {
    line1: trim(serviceAddressLine1),
    ...(trim(serviceAddressLine2) ? { line2: trim(serviceAddressLine2) } : {}),
    ...serviceArea,
  };
  return { serviceArea, serviceAddress };
};

/**
 * Initial form values from an address saved on the user's profile.
 *
 * @param {Object} savedAddress currentUser.attributes.profile.protectedData.serviceAddress
 * @returns {Object}
 */
export const getServiceAddressInitialValues = savedAddress => {
  const { line1, line2, city, state, postalCode } = savedAddress || {};
  return {
    serviceAddressLine1: line1,
    serviceAddressLine2: line2,
    serviceCity: city,
    serviceState: state || 'NC',
    servicePostalCode: postalCode,
  };
};

export default ServiceAddress;
