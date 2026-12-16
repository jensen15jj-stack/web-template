import {
  isActiveDutyStatus,
  filterOffDutyFieldProps,
  stripOffDutyUnlessActiveDuty,
} from './serviceMember';

const userFields = [
  {
    key: 'serviceStatus',
    enumOptions: [
      { option: 'active-duty', label: 'Active Duty' },
      { option: 'veteran', label: 'Veteran' },
      { option: 'retired', label: 'Retired' },
      { option: 'reserve', label: 'Reserve' },
    ],
  },
];

const fieldProps = [
  { key: 'pub_branch', fieldConfig: { key: 'branch' } },
  { key: 'priv_offDutyApproval', fieldConfig: { key: 'offDutyApproval' } },
];

describe('serviceMember off-duty helpers', () => {
  it('recognizes Active Duty by label or option ID', () => {
    expect(isActiveDutyStatus('active-duty', userFields)).toBe(true);
    expect(isActiveDutyStatus('activeDuty', [])).toBe(true);
    expect(isActiveDutyStatus('veteran', userFields)).toBe(false);
    expect(isActiveDutyStatus('reserve', userFields)).toBe(false);
    expect(isActiveDutyStatus(undefined, userFields)).toBe(false);
  });

  it('shows the off-duty field only for Active Duty', () => {
    expect(filterOffDutyFieldProps(fieldProps, 'active-duty', userFields)).toHaveLength(2);
    expect(filterOffDutyFieldProps(fieldProps, 'veteran', userFields)).toEqual([fieldProps[0]]);
    expect(filterOffDutyFieldProps(fieldProps, undefined, userFields)).toEqual([fieldProps[0]]);
  });

  it('drops a leftover off-duty answer when status is not Active Duty', () => {
    const values = { pub_serviceStatus: 'veteran', priv_offDutyApproval: 'approved' };
    expect(stripOffDutyUnlessActiveDuty(values, userFields)).toEqual({
      pub_serviceStatus: 'veteran',
    });
    const ad = { pub_serviceStatus: 'active-duty', priv_offDutyApproval: 'approved' };
    expect(stripOffDutyUnlessActiveDuty(ad, userFields)).toEqual(ad);
  });
});

describe('public service line', () => {
  const { getServiceLine, getServiceParts } = require('./serviceMember');
  const config = {
    user: {
      userFields: [
        ...userFields,
        { key: 'branch', enumOptions: [{ option: 'air-force', label: 'Air Force' }] },
      ],
    },
  };
  const userWith = status => ({
    attributes: { profile: { publicData: { branch: 'air-force', serviceStatus: status } } },
  });

  it('hides branch and status for Active Duty', () => {
    expect(getServiceLine(userWith('active-duty'), config)).toBe(null);
    expect(getServiceParts(userWith('active-duty'), config)).toEqual({
      branch: null,
      status: null,
    });
  });

  it('shows branch and status for Veterans and Retirees', () => {
    expect(getServiceLine(userWith('veteran'), config)).toBe('Air Force Veteran');
    expect(getServiceLine(userWith('retired'), config)).toBe('Air Force Retired');
  });
});
