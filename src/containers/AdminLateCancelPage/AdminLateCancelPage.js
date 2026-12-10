import React, { useState } from 'react';

import { formatMoney } from '../../util/currency';
import { useIntl } from '../../util/reactIntl';
import { types as sdkTypes } from '../../util/sdkLoader';
import { lateCancelPreview, lateCancelExecute } from '../../util/api';

import { Page, LayoutSingleColumn, PrimaryButton, SecondaryButton } from '../../components';

import TopbarContainer from '../../containers/TopbarContainer/TopbarContainer';
import FooterContainer from '../../containers/FooterContainer/FooterContainer';

import css from './AdminLateCancelPage.module.css';

const { Money } = sdkTypes;

const toMoney = m => (m ? new Money(m.amount, m.currency) : null);

/**
 * Operator tool: cancel a paid booking less than 24 hours before the start,
 * keeping the customer's service fee and refunding the rest. Allowed users are set with
 * ADMIN_USER_IDS on the server; everyone else gets "Not allowed".
 *
 * @component
 * @returns {JSX.Element}
 */
const AdminLateCancelPage = () => {
  const intl = useIntl();
  const [txId, setTxId] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const fmt = m => (m ? formatMoney(intl, toMoney(m)) : '–');
  const id = txId.trim();

  const run = (fn, isExecute) => {
    setBusy(true);
    setError(null);
    fn(id)
      .then(result => {
        setData(result);
        if (isExecute) setConfirmed(false);
      })
      .catch(e => setError(e?.error || e?.message || 'Something went wrong.'))
      .finally(() => setBusy(false));
  };

  const start = data?.bookingStart ? new Date(data.bookingStart) : null;

  return (
    <Page title="Late cancellation | American Neighbor" scrollingDisabled={false}>
      <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
        <div className={css.root}>
          <h1 className={css.title}>Late cancellation</h1>
          <p className={css.intro}>
            For a customer who cancels less than 24 hours before a paid booking. The customer gets
            back everything except the service fee, the provider is not paid, and the time slot
            opens up again. For 24+ hours notice, cancel in Console instead (full refund).
          </p>

          <label className={css.label} htmlFor="txId">
            Transaction ID (from Console &gt; Transactions)
          </label>
          <div className={css.row}>
            <input
              id="txId"
              className={css.input}
              value={txId}
              onChange={e => {
                setTxId(e.target.value);
                setData(null);
                setConfirmed(false);
              }}
              placeholder="6b1a044c-a73c-42c1-86cf-77ea69a538c6"
            />
            <SecondaryButton
              className={css.button}
              type="button"
              disabled={!id || busy}
              onClick={() => run(lateCancelPreview, false)}
            >
              Look up
            </SecondaryButton>
          </div>

          {error ? <p className={css.error}>{error}</p> : null}

          {data ? (
            <div className={css.card}>
              <p className={css.cardTitle}>{data.listingTitle}</p>
              <dl className={css.facts}>
                <dt>Customer</dt>
                <dd>{data.customerName}</dd>
                <dt>Provider</dt>
                <dd>{data.providerName}</dd>
                <dt>Job starts</dt>
                <dd>
                  {start ? start.toLocaleString() : '–'}
                  {typeof data.hoursUntilStart === 'number'
                    ? ` (${data.hoursUntilStart.toFixed(1)} hours from now)`
                    : ''}
                </dd>
                <dt>Customer paid</dt>
                <dd>{fmt(data.payin)}</dd>
                <dt>Service fee kept</dt>
                <dd>{fmt(data.fee)}</dd>
                <dt>Refund to customer</dt>
                <dd className={css.strong}>{fmt(data.refund)}</dd>
                <dt>Provider receives</dt>
                <dd>$0.00</dd>
              </dl>

              {data.alreadyDone ? (
                <p className={css.success}>
                  Done. This booking was cancelled with the late fee
                  {data.stripeRefundId ? ` (Stripe refund ${data.stripeRefundId})` : ''}.
                </p>
              ) : !data.canCancel ? (
                <p className={css.error}>{data.reason}</p>
              ) : (
                <>
                  {!data.isWithin24h ? (
                    <p className={css.warning}>
                      This job starts more than 24 hours from now. Under the Terms that is a free
                      cancellation: cancel it in Console instead.
                    </p>
                  ) : null}
                  <label className={css.confirm}>
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={e => setConfirmed(e.target.checked)}
                    />{' '}
                    The customer asked to cancel less than 24 hours before the start. Refund{' '}
                    {fmt(data.refund)} and keep the {fmt(data.fee)} service fee.
                  </label>
                  <PrimaryButton
                    className={css.cancelButton}
                    type="button"
                    disabled={!confirmed || busy}
                    inProgress={busy}
                    onClick={() => run(lateCancelExecute, true)}
                  >
                    Cancel with late fee
                  </PrimaryButton>
                </>
              )}
            </div>
          ) : null}
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default AdminLateCancelPage;
