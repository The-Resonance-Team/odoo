import { describe, expect, test } from 'bun:test';
import {
  computePresenceState,
  computePublicPresenceState,
  HR_PRESENCE_STATE_LABELS,
  presenceStateLabel,
} from '@odoo/addon-hr-presence';

// Odoo 20 source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee), _compute_presence_state :145-161. hr_presence ships no
// tests; the state values also appear in
// odoo-old/addons/hr/tests/test_hr_employee.py:906-955
// (test_presence_state_groupby) and
// odoo-old/addons/hr_attendance/tests/test_hr_attendance_process.py:61-71.

describe('presence status values', () => {
  // The selection is hr/models/hr_employee.py:129-132, extended by hr_presence.
  test('each state has its display label', () => {
    expect(presenceStateLabel('present')).toBe('Present');
    expect(presenceStateLabel('absent')).toBe('Absent');
    expect(presenceStateLabel('out_of_working_hour')).toBe('Off-Hours');
    expect(HR_PRESENCE_STATE_LABELS).toEqual({
      present: 'Present',
      absent: 'Absent',
      out_of_working_hour: 'Off-Hours',
    });
  });

  test('the public employee copies the employee state', () => {
    // hr/models/hr_employee_public.py:165-166 delegates with
    // _compute_from_employee('hr_presence_state').
    for (const state of ['present', 'absent', 'out_of_working_hour'] as const) {
      expect(computePublicPresenceState(state)).toBe(state);
    }
  });
});

describe('presence state', () => {
  const base = {
    baseState: 'out_of_working_hour' as const,
    controlEmail: false,
    controlIp: true,
    lastComputeDate: new Date('2026-02-05T08:00:00Z') as Date | null,
    isWorkingNow: true,
    emailSent: false,
    ipConnected: false,
    manuallySetPresent: false,
    isAbsent: false,
    now: new Date('2026-02-05T12:00:00Z'),
  };

  // _compute_presence_state (:145-161).
  test('without a control the super state is kept', () => {
    expect(computePresenceState({ ...base, baseState: 'present', controlIp: false })).toBe(
      'present',
    );
    expect(
      computePresenceState({ ...base, baseState: 'absent', controlEmail: false, controlIp: false }),
    ).toBe('absent');
  });

  test('an activity flag with a same-day compute is present', () => {
    expect(computePresenceState({ ...base, ipConnected: true })).toBe('present');
    expect(computePresenceState({ ...base, emailSent: true })).toBe('present');
    expect(computePresenceState({ ...base, manuallySetPresent: true })).toBe('present');
  });

  test('the day-of-month comparison ignores the month', () => {
    // Odoo compares last_compute.day with now.day only.
    expect(
      computePresenceState({
        ...base,
        lastComputeDate: new Date('2026-01-05T08:00:00Z'),
        ipConnected: true,
      }),
    ).toBe('present');
    expect(
      computePresenceState({
        ...base,
        lastComputeDate: new Date('2026-02-04T08:00:00Z'),
        ipConnected: true,
      }),
    ).toBe('out_of_working_hour');
  });

  test('a working absent employee without a flag is absent', () => {
    expect(computePresenceState({ ...base, isAbsent: true })).toBe('absent');
  });

  test('an activity flag wins over absence', () => {
    expect(computePresenceState({ ...base, isAbsent: true, emailSent: true })).toBe('present');
  });

  test('a flag without a last compute date is off-hours', () => {
    expect(
      computePresenceState({
        ...base,
        lastComputeDate: null,
        emailSent: true,
        isAbsent: true,
      }),
    ).toBe('out_of_working_hour');
  });

  test('a non-working employee is off-hours', () => {
    expect(computePresenceState({ ...base, isWorkingNow: false, isAbsent: true })).toBe(
      'out_of_working_hour',
    );
  });

  test('a non-working employee with a flag is off-hours', () => {
    expect(computePresenceState({ ...base, isWorkingNow: false, ipConnected: true })).toBe(
      'out_of_working_hour',
    );
  });
});
