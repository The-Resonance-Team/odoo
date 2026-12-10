import { describe, expect, test } from 'bun:test';

import type { ContractCheckLeave, LeaveContractVersion } from '../index';
import { checkContracts, checkDate, checkDateState, checkMaxAbsencePerDay } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _check_contracts :696-725, _check_max_absence_per_day :1487-1521,
//   _check_date :1523-1531, _check_date_state :1533-1547.

const version = (overrides: Partial<LeaveContractVersion> = {}): LeaveContractVersion => ({
  name: 'Full time',
  employeeName: 'John Doe',
  dateStart: '2030-01-01',
  dateEnd: '2030-12-31',
  contractDateStart: '2030-01-01',
  resourceCalendarId: 40n,
  ...overrides,
});

const contractLeave = (overrides: Partial<ContractCheckLeave> = {}): ContractCheckLeave => ({
  id: 1n,
  displayName: 'John Doe: Vacation',
  employeeId: 10n,
  timeRuleId: null,
  requestDateFrom: '2030-09-02',
  requestDateTo: '2030-09-03',
  versions: [version()],
  ...overrides,
});

describe('checkContracts (_check_contracts, :696-725)', () => {
  test('two overlapping versions with different calendars are refused', () => {
    const message = checkContracts({
      leaves: [
        contractLeave({
          versions: [version(), version({ name: 'Part time', resourceCalendarId: 35n })],
        }),
      ],
    });
    expect(message).toContain('different working schedules');
    expect(message).toContain('John Doe: Vacation');
  });

  test('overlapping versions with the same calendar are accepted', () => {
    expect(
      checkContracts({
        leaves: [contractLeave({ versions: [version(), version({ name: 'Other' })] })],
      }),
    ).toBeNull();
  });

  test('a version outside the request dates does not count', () => {
    // _get_overlapping_contracts filters with _is_overlapping_period (:694).
    expect(
      checkContracts({
        leaves: [
          contractLeave({
            versions: [
              version(),
              version({ dateStart: '2029-01-01', dateEnd: '2029-12-31', resourceCalendarId: 35n }),
            ],
          }),
        ],
      }),
    ).toBeNull();
  });

  test('a version without a contract is not overlapping', () => {
    expect(
      checkContracts({
        leaves: [
          contractLeave({
            versions: [
              version(),
              version({ name: 'No contract', contractDateStart: null, resourceCalendarId: 35n }),
            ],
          }),
        ],
      }),
    ).toBeNull();
  });

  test('unset calendars do not count as a distinct calendar', () => {
    // len(versions.resource_calendar_id) ignores an empty many2one.
    expect(
      checkContracts({
        leaves: [
          contractLeave({
            versions: [
              version({ resourceCalendarId: null }),
              version({ name: 'Other', resourceCalendarId: 40n }),
            ],
          }),
        ],
      }),
    ).toBeNull();
  });

  test('the context skip disables the check (:704-705)', () => {
    expect(
      checkContracts({
        skip: true,
        leaves: [
          contractLeave({
            versions: [version(), version({ name: 'Part time', resourceCalendarId: 35n })],
          }),
        ],
      }),
    ).toBeNull();
  });

  test('time rule outputs are skipped (:706)', () => {
    expect(
      checkContracts({
        leaves: [
          contractLeave({
            timeRuleId: 9n,
            versions: [version(), version({ name: 'Part time', resourceCalendarId: 35n })],
          }),
        ],
      }),
    ).toBeNull();
  });
});

describe('checkMaxAbsencePerDay (_check_max_absence_per_day, :1487-1521)', () => {
  const input = {
    requestUnit: 'hour' as const,
    countAs: 'absence',
    hasCalendar: true,
    requestDateFrom: '2030-09-02',
    requestDateTo: '2030-09-02',
    numberOfHours: 9,
    expectedAttendanceHours: 8,
    calendarIsFlexible: false,
  };

  test('more absence hours than the planned hours is refused', () => {
    // base = min(8, 24) = 8.
    expect(checkMaxAbsencePerDay(input)).toContain('Maximum allowed absence: 8 hours');
  });

  test('exactly the planned hours is accepted', () => {
    expect(checkMaxAbsencePerDay({ ...input, numberOfHours: 8 })).toBeNull();
  });

  test('a flexible schedule allows 24 hours per day (:1503-1504)', () => {
    expect(checkMaxAbsencePerDay({ ...input, calendarIsFlexible: true })).toBeNull();
  });

  test('the localization hook can raise the maximum (:1481-1490)', () => {
    expect(
      checkMaxAbsencePerDay({ ...input, getMaxAllowedAbsenceHours: (base) => base + 2 }),
    ).toBeNull();
  });

  test('only absences requested in hours are checked (:1490-1491)', () => {
    expect(checkMaxAbsencePerDay({ ...input, requestUnit: 'day' })).toBeNull();
    expect(checkMaxAbsencePerDay({ ...input, countAs: 'working_time' })).toBeNull();
  });

  test('a leave without calendar or dates is skipped (:1494-1496)', () => {
    expect(checkMaxAbsencePerDay({ ...input, hasCalendar: false })).toBeNull();
    expect(checkMaxAbsencePerDay({ ...input, requestDateTo: null })).toBeNull();
  });
});

describe('checkDate (_check_date, :1523-1531)', () => {
  test('an overlapping-leave warning is refused', () => {
    expect(checkDate({ leaves: [{ state: 'confirm', dashboardWarningMessage: 'Overlap' }] })).toBe(
      'Overlap',
    );
  });

  test('refused and cancelled requests are skipped (:1528-1529)', () => {
    expect(
      checkDate({
        leaves: [
          { state: 'refuse', dashboardWarningMessage: 'Overlap' },
          { state: 'cancel', dashboardWarningMessage: 'Overlap' },
        ],
      }),
    ).toBeNull();
  });

  test('the context skip disables the check (:1525-1526)', () => {
    expect(
      checkDate({
        skip: true,
        leaves: [{ state: 'confirm', dashboardWarningMessage: 'Overlap' }],
      }),
    ).toBeNull();
  });
});

describe('checkDateState (_check_date_state, :1533-1547)', () => {
  const approved = {
    state: 'validate',
    employeeName: 'John Doe',
    dateFrom: new Date('2030-09-02T08:00:00Z'),
    dateTo: new Date('2030-09-02T16:00:00Z'),
  };

  test('an approved request may not be modified', () => {
    expect(checkDateState({ leaves: [approved] })).toContain('unapprove it first');
  });

  test('a request awaiting second approval is also refused', () => {
    expect(checkDateState({ leaves: [{ ...approved, state: 'validate1' }] })).not.toBeNull();
  });

  test('a request to approve can be modified', () => {
    expect(checkDateState({ leaves: [{ ...approved, state: 'confirm' }] })).toBeNull();
  });

  test('the import hint is appended in import mode (:1541-1543)', () => {
    expect(checkDateState({ leaves: [approved], importFile: true })).toContain('External ID');
  });

  test('the context skip disables the check (:1535-1536)', () => {
    expect(checkDateState({ skip: true, leaves: [approved] })).toBeNull();
  });
});
