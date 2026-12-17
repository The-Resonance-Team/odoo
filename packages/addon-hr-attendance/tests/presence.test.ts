import { describe, expect, test } from 'bun:test';
import { computePresenceCheck, computePresenceState } from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee). hr_presence ships no tests; the cases derive from the source.
// The state is also read by odoo-old/addons/hr_attendance/tests/
// test_hr_attendance_process.py:61-71.

describe('presence check', () => {
  // _check_presence (:22-66).
  test('an employee with a configured IP is connected', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1,10.0.0.2',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([
          [1, ['10.0.0.2']],
          [2, ['192.168.0.1']],
        ]),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [1], emailSent: [], remaining: [2] });
  });

  test('the IP list is split without trimming', () => {
    // ip_list.split(',') keeps the space of "10.0.0.1, 10.0.0.2".
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1, 10.0.0.2',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([
          [1, ['10.0.0.2']],
          [2, [' 10.0.0.2']],
        ]),
        sentEmails: new Map(),
      }).ipConnected,
    ).toEqual([2]);
  });

  test('an empty IP list matches nothing', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1],
        controlIp: true,
        ipList: null,
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [], emailSent: [], remaining: [1] });
  });

  test('an employee without a logged IP is not connected', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[2, ['10.0.0.1']]]),
        sentEmails: new Map(),
      }).ipConnected,
    ).toEqual([2]);
  });

  test('the email threshold runs on the employees left by the IP control', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2, 3],
        controlIp: true,
        ipList: '10.0.0.1',
        controlEmail: true,
        emailAmount: 2,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map([
          [1, 10],
          [2, 2],
          [3, 1],
        ]),
      }),
    ).toEqual({ ipConnected: [1], emailSent: [2], remaining: [3] });
  });

  test('the threshold is inclusive', () => {
    // sent_emails >= threshold.
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: null,
        controlEmail: true,
        emailAmount: 3,
        employeeIps: new Map(),
        sentEmails: new Map([
          [1, 3],
          [2, 2],
        ]),
      }).emailSent,
    ).toEqual([1]);
  });

  test('both controls off leave every employee', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: '10.0.0.1',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map([[1, 100]]),
      }),
    ).toEqual({ ipConnected: [], emailSent: [], remaining: [1, 2] });
  });

  test('a zero email threshold marks everyone still checked', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: null,
        controlEmail: true,
        emailAmount: 0,
        employeeIps: new Map(),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [], emailSent: [1, 2], remaining: [] });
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

  // _compute_presence_state (:146-161).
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
