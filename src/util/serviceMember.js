/**
 * American Neighbor: provider service line ("Air Force Veteran", "Army Active Duty").
 *
 * Branch and service status are Console user fields (Users > User fields) with IDs
 * `branch` and `serviceStatus`. Labels come from the option names set in Console, so
 * renaming an option there (e.g. "Marines" -> "Marine Corps") updates the site with no code change.
 * Ranks and bases are intentionally never shown. Active Duty providers show neither branch nor
 * status (see isActiveDutyStatus); Guard, Reserve, Veteran and Retired providers do.
 */

export const BRANCH_FIELD_KEY = 'branch';
export const SERVICE_STATUS_FIELD_KEY = 'serviceStatus';

/**
 * Off-duty employment attestation (Console user field, private, provider only).
 * Shown and required only when the service status is Active Duty. Veterans,
 * Retirees, and Guard/Reserve members never see it.
 */
export const OFF_DUTY_FIELD_KEY = 'offDutyApproval';
const SERVICE_STATUS_FORM_NAME = `pub_${SERVICE_STATUS_FIELD_KEY}`;

const normalize = s => `${s || ''}`.toLowerCase().replace(/[^a-z]/g, '');

/**
 * True when the given serviceStatus option value means Active Duty. Matches on the
 * Console option label ("Active Duty") or the option ID ("active-duty", "activeDuty").
 * @param {string} statusValue option value saved in publicData.serviceStatus
 * @param {Array} userFields config.user.userFields
 * @returns {boolean}
 */
export const isActiveDutyStatus = (statusValue, userFields) => {
  if (!statusValue) {
    return false;
  }
  const label = getOptionLabel(userFields, SERVICE_STATUS_FIELD_KEY, statusValue);
  return normalize(label) === 'activeduty' || normalize(statusValue) === 'activeduty';
};

const isOffDutyFieldProp = fieldProp => fieldProp?.fieldConfig?.key === OFF_DUTY_FIELD_KEY;

/**
 * Drops the off-duty field from a list of user field input props unless the
 * person is Active Duty.
 * @param {Array} userFieldProps from getPropsForCustomUserFieldInputs
 * @param {string} statusValue current serviceStatus value
 * @param {Array} userFields config.user.userFields
 * @returns {Array}
 */
export const filterOffDutyFieldProps = (userFieldProps, statusValue, userFields) =>
  isActiveDutyStatus(statusValue, userFields)
    ? userFieldProps
    : (userFieldProps || []).filter(fp => !isOffDutyFieldProp(fp));

/**
 * Reads the serviceStatus value out of sign-up form values.
 * @param {Object} values form values
 * @returns {string|undefined}
 */
export const getServiceStatusFromFormValues = values => values?.[SERVICE_STATUS_FORM_NAME];

/**
 * Removes any off-duty answer from sign-up form values when the person is not Active Duty
 * (for example, they picked Active Duty, answered, then switched to Veteran).
 * @param {Object} values form values
 * @param {Array} userFields config.user.userFields
 * @returns {Object}
 */
export const stripOffDutyUnlessActiveDuty = (values, userFields) => {
  if (isActiveDutyStatus(getServiceStatusFromFormValues(values), userFields)) {
    return values;
  }
  const cleaned = { ...values };
  ['priv', 'prot', 'pub'].forEach(prefix => {
    delete cleaned[`${prefix}_${OFF_DUTY_FIELD_KEY}`];
  });
  return cleaned;
};

const getOptionLabel = (userFields, key, value) => {
  if (!value) {
    return null;
  }
  const field = (userFields || []).find(f => f.key === key);
  const option = field?.enumOptions?.find(o => `${o.option}` === `${value}`);
  return option?.label || null;
};

/**
 * @param {Object} user API entity (listing author or current user)
 * @param {Object} config app config from useConfiguration()
 * @returns {string|null} e.g. "Air Force Veteran", or null if nothing is set
 */
export const getServiceLine = (user, config) => {
  const publicData = user?.attributes?.profile?.publicData || {};
  const userFields = config?.user?.userFields || [];

  // Active Duty providers never show branch or status publicly (ethics: no use of a current
  // government position to promote a private business).
  if (isActiveDutyStatus(publicData[SERVICE_STATUS_FIELD_KEY], userFields)) {
    return null;
  }

  const branch = getOptionLabel(userFields, BRANCH_FIELD_KEY, publicData[BRANCH_FIELD_KEY]);
  const status = getOptionLabel(
    userFields,
    SERVICE_STATUS_FIELD_KEY,
    publicData[SERVICE_STATUS_FIELD_KEY]
  );

  const parts = [branch, status].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : null;
};

/**
 * Branch and status labels separately, e.g. { branch: 'Air Force', status: 'Active Duty' }.
 * @param {Object} user API entity
 * @param {Object} config app config
 * @returns {{ branch: string|null, status: string|null }}
 */
export const getServiceParts = (user, config) => {
  const publicData = user?.attributes?.profile?.publicData || {};
  const userFields = config?.user?.userFields || [];
  if (isActiveDutyStatus(publicData[SERVICE_STATUS_FIELD_KEY], userFields)) {
    return { branch: null, status: null };
  }
  return {
    branch: getOptionLabel(userFields, BRANCH_FIELD_KEY, publicData[BRANCH_FIELD_KEY]),
    status: getOptionLabel(
      userFields,
      SERVICE_STATUS_FIELD_KEY,
      publicData[SERVICE_STATUS_FIELD_KEY]
    ),
  };
};
