import React from 'react';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { Heading } from '../../../components';

import css from './TransactionPanel.module.css';

// Booking states that end the job; they all show the "completed" steps.
const COMPLETED_STATES = ['delivered', 'reviewed-by-customer', 'reviewed-by-provider', 'reviewed'];

// How many step lines each role + state has in en.json
// (TransactionPanel.nextSteps.<role>.<group>.<n>).
const STEP_COUNTS = {
  customer: { preauthorized: 4, accepted: 5, closed: 2, completed: 3, canceled: 2 },
  provider: { preauthorized: 5, accepted: 5, closed: 1, completed: 2, canceled: 2 },
};

const groupForState = processState => {
  if (COMPLETED_STATES.includes(processState)) return 'completed';
  if (processState === 'declined' || processState === 'expired') return 'closed';
  if (['preauthorized', 'accepted', 'canceled'].includes(processState)) return processState;
  return null;
};

/**
 * "What happens next" instructions for each side of a booking.
 *
 * Shown on the booking inbox page for the calendar booking process. The text says what the
 * person should do now and what happens automatically (hold, charge, payout, reviews), matching
 * the timers in ext/transaction-processes/default-booking/process.edn:
 * request expires 6 days after the request, 1 day before the start or at the end, whichever is
 * first; the booking completes 2 days after it ends; reviews close 7 days after it ends.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {string} props.processName
 * @param {string} props.processState
 * @param {'customer'|'provider'} props.transactionRole
 * @param {string} [props.otherUserName] the other party's display name
 * @returns {JSX.Element|null}
 */
const NextStepsMaybe = props => {
  const intl = useIntl();
  const { className, processName, processState, transactionRole, otherUserName } = props;
  if (processName !== 'default-booking') {
    return null;
  }
  const group = groupForState(processState);
  const count = STEP_COUNTS[transactionRole]?.[group];
  if (!group || !count) {
    return null;
  }
  const name =
    otherUserName ||
    intl.formatMessage({ id: `TransactionPanel.nextSteps.${transactionRole}.fallbackName` });
  const prefix = `TransactionPanel.nextSteps.${transactionRole}.${group}`;
  const steps = Array.from({ length: count }, (_, i) => `${prefix}.${i + 1}`);

  return (
    <div className={classNames(css.nextStepsContainer, className)}>
      <Heading as="h3" rootClassName={css.sectionHeading}>
        <FormattedMessage id="TransactionPanel.nextSteps.heading" />
      </Heading>
      <ul className={css.nextStepsList}>
        {steps.map(id => (
          <li key={id} className={css.nextStepsItem}>
            <FormattedMessage id={id} values={{ name }} />
          </li>
        ))}
      </ul>
    </div>
  );
};

export default NextStepsMaybe;
