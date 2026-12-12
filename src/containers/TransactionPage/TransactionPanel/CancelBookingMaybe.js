import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { formatMoney } from '../../../util/currency';
import { types as sdkTypes } from '../../../util/sdkLoader';
import { cancelBookingExecute, cancelBookingPreview } from '../../../util/api';

import { Form, FieldSelect, FieldTextInput, PrimaryButton } from '../../../components';

import css from './CancelBookingMaybe.module.css';

const { Money } = sdkTypes;

const PENDING_TRANSITIONS = ['transition/confirm-payment'];
const ACCEPTED_TRANSITIONS = ['transition/accept', 'transition/operator-accept'];

// Keep in sync with REASONS in server/api/cancel-booking.js.
const REASONS = {
  customer: [
    'schedule-changed',
    'found-someone-else',
    'no-longer-needed',
    'emergency',
    'price',
    'other',
  ],
  provider: [
    'schedule-conflict',
    'emergency',
    'cannot-do-job',
    'customer-asked',
    'safety-concern',
    'other',
  ],
};

const toMoney = m => (m ? new Money(m.amount, m.currency) : null);

/**
 * Self-serve "Cancel booking" for calendar bookings. Customers can withdraw a request or cancel
 * a confirmed booking; providers can cancel a booking they accepted. The server decides the
 * refund (see server/api/cancel-booking.js) and this card shows it before they confirm.
 *
 * @component
 * @param {Object} props
 * @param {string} props.processName
 * @param {string} props.lastTransition
 * @param {'customer'|'provider'} props.transactionRole
 * @param {string} props.transactionId transaction UUID string
 * @param {Date|string} [props.bookingStart]
 * @returns {JSX.Element|null}
 */
const CancelBookingMaybe = props => {
  const intl = useIntl();
  const { processName, lastTransition, transactionRole, transactionId, bookingStart } = props;
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [done, setDone] = useState(false);

  const isPending = PENDING_TRANSITIONS.includes(lastTransition);
  const isAccepted = ACCEPTED_TRANSITIONS.includes(lastTransition);
  const startsInFuture = bookingStart ? new Date(bookingStart).getTime() > Date.now() : false;
  const roleCanCancel =
    (transactionRole === 'customer' && (isPending || isAccepted)) ||
    (transactionRole === 'provider' && isAccepted);

  if (processName !== 'default-booking' || !transactionId || !roleCanCancel || !startsInFuture) {
    return null;
  }

  const handleOpen = () => {
    setOpen(true);
    setLoadError(null);
    cancelBookingPreview(transactionId)
      .then(setPlan)
      .catch(() => setLoadError(true));
  };

  const handleSubmit = values => {
    setSubmitError(null);
    return cancelBookingExecute(transactionId, { reason: values.reason, note: values.note || '' })
      .then(() => {
        setDone(true);
        window.location.reload();
      })
      .catch(e => setSubmitError(e?.error || true));
  };

  if (!open) {
    return (
      <div className={css.closed}>
        <button type="button" className={css.openButton} onClick={handleOpen}>
          <FormattedMessage
            id={isPending ? 'CancelBooking.openWithdraw' : 'CancelBooking.open'}
          />
        </button>
      </div>
    );
  }

  const policyText = () => {
    if (!plan) return null;
    if (!plan.allowed) {
      return <FormattedMessage id={`CancelBooking.notAllowed.${plan.code || 'default'}`} />;
    }
    const values = {
      refund: plan.refund ? formatMoney(intl, toMoney(plan.refund)) : '',
      fee: plan.feeKept ? formatMoney(intl, toMoney(plan.feeKept)) : '',
      b: chunks => <strong>{chunks}</strong>,
    };
    return <FormattedMessage id={`CancelBooking.policy.${plan.policy}`} values={values} />;
  };

  const reasons = REASONS[transactionRole] || [];

  return (
    <section className={css.root}>
      <h3 className={css.title}>
        <FormattedMessage id={isPending ? 'CancelBooking.titleWithdraw' : 'CancelBooking.title'} />
      </h3>

      {loadError ? (
        <p className={css.error}>
          <FormattedMessage id="CancelBooking.loadError" />
        </p>
      ) : !plan ? (
        <p className={css.text}>
          <FormattedMessage id="CancelBooking.loading" />
        </p>
      ) : (
        <p className={plan.policy === 'late' ? css.policyWarning : css.policy}>{policyText()}</p>
      )}

      {plan && plan.allowed ? (
        <FinalForm
          onSubmit={handleSubmit}
          render={({ handleSubmit: onSubmit, submitting, values }) => (
            <Form onSubmit={onSubmit} className={css.form}>
              <FieldSelect
                id="cancelReason"
                name="reason"
                label={intl.formatMessage({ id: 'CancelBooking.reasonLabel' })}
                validate={v =>
                  v ? undefined : intl.formatMessage({ id: 'CancelBooking.reasonRequired' })
                }
              >
                <option value="" disabled>
                  {intl.formatMessage({ id: 'CancelBooking.reasonPlaceholder' })}
                </option>
                {reasons.map(r => (
                  <option key={r} value={r}>
                    {intl.formatMessage({ id: `CancelBooking.reason.${r}` })}
                  </option>
                ))}
              </FieldSelect>
              <FieldTextInput
                id="cancelNote"
                name="note"
                type="textarea"
                className={css.note}
                maxLength={500}
                label={intl.formatMessage({ id: 'CancelBooking.noteLabel' })}
                placeholder={intl.formatMessage({ id: 'CancelBooking.notePlaceholder' })}
              />
              <p className={css.private}>
                <FormattedMessage id="CancelBooking.private" />
              </p>
              {submitError ? (
                <p className={css.error}>
                  <FormattedMessage id="CancelBooking.submitError" />
                </p>
              ) : null}
              <div className={css.actions}>
                <PrimaryButton
                  type="submit"
                  className={css.confirm}
                  inProgress={submitting || done}
                  disabled={!values.reason || submitting || done}
                >
                  <FormattedMessage
                    id={isPending ? 'CancelBooking.confirmWithdraw' : 'CancelBooking.confirm'}
                  />
                </PrimaryButton>
                <button
                  type="button"
                  className={css.keep}
                  onClick={() => setOpen(false)}
                  disabled={submitting || done}
                >
                  <FormattedMessage id="CancelBooking.keep" />
                </button>
              </div>
            </Form>
          )}
        />
      ) : (
        <div className={css.actions}>
          <button type="button" className={css.keep} onClick={() => setOpen(false)}>
            <FormattedMessage id="CancelBooking.close" />
          </button>
        </div>
      )}
    </section>
  );
};

export default CancelBookingMaybe;
