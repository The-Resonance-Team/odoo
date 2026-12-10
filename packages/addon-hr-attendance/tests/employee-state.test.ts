import { describe, expect, test } from 'bun:test';
import {
  computeAttendanceManager,
  computeAttendanceState,
  computeDisplayAttendances,
  computeHoursLastMonth,
  computeLastAttendanceId,
  computePresenceIcon,
  computeAttendancePresenceState,
  computeTotalOvertime,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_employee.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.

describe('attendance manager', () => {
  // _compute_attendance_manager (:158-167).
  test('follows the parent user while the manager is the old parent', () => {
    expect(
      computeAttendanceManager({
        parentUserId: 7,
        originParentUserId: 5,
        attendanceManagerId: 5,
      }),
    ).toBe(7);
  });

  test('keeps a manual manager when the parent changed', () => {
    expect(
      computeAttendanceManager({
        parentUserId: 7,
        originParentUserId: 5,
        attendanceManagerId: 9,
      }),
    ).toBe(9);
  });

  test('an unset manager stays unset', () => {
    expect(
      computeAttendanceManager({
        parentUserId: 7,
        originParentUserId: null,
        attendanceManagerId: null,
      }),
    ).toBeNull();
  });
});

describe('display attendances', () => {
  // _compute_display_attendances (:182-197).
  test('no current user displays nothing', () => {
    expect(
      computeDisplayAttendances({
        hasCurrentUser: false,
        hasAttendanceUserGroup: true,
        isAttendanceOfficer: true,
        attendanceManagerId: 1,
        currentUserId: 1,
        hasAttendanceOwnReaderGroup: true,
        isUsersEmployee: true,
      }),
    ).toBe(false);
  });

  test('a manager sees them', () => {
    expect(
      computeDisplayAttendances({
        hasCurrentUser: true,
        hasAttendanceUserGroup: true,
        isAttendanceOfficer: false,
        attendanceManagerId: null,
        currentUserId: 1,
        hasAttendanceOwnReaderGroup: false,
        isUsersEmployee: false,
      }),
    ).toBe(true);
  });

  test('an officer managing the employee sees them', () => {
    expect(
      computeDisplayAttendances({
        hasCurrentUser: true,
        hasAttendanceUserGroup: false,
        isAttendanceOfficer: true,
        attendanceManagerId: 3,
        currentUserId: 3,
        hasAttendanceOwnReaderGroup: false,
        isUsersEmployee: false,
      }),
    ).toBe(true);
  });

  test('an own reader sees their own employees only', () => {
    const base = {
      hasCurrentUser: true,
      hasAttendanceUserGroup: false,
      isAttendanceOfficer: false,
      attendanceManagerId: null,
      currentUserId: 3,
      hasAttendanceOwnReaderGroup: true,
    };
    expect(computeDisplayAttendances({ ...base, isUsersEmployee: true })).toBe(true);
    expect(computeDisplayAttendances({ ...base, isUsersEmployee: false })).toBe(false);
  });
});

describe('total overtime', () => {
  // _compute_total_overtime (:198-210).
  test('sums the validated time-rule hours only', () => {
    expect(
      computeTotalOvertime([
        { timeRuleId: 2, state: 'validated', workedHours: 1.5 },
        { timeRuleId: 2, state: 'draft', workedHours: 4 },
        { timeRuleId: null, state: 'validated', workedHours: 8 },
        { timeRuleId: 3, state: 'validated', workedHours: null },
      ]),
    ).toBe(1.5);
  });

  test('no attendance means zero', () => {
    expect(computeTotalOvertime([])).toBe(0);
  });
});

describe('hours last month', () => {
  // _compute_hours_last_month (:212-238).
  const now = new Date('2024-02-15T12:00:00Z');

  test('the current month is summed in the employee timezone and split', () => {
    const result = computeHoursLastMonth({
      now,
      tz: 'UTC',
      attendances: [
        {
          checkIn: new Date('2024-02-03T08:00:00Z'),
          checkOut: new Date('2024-02-03T10:00:00Z'),
          workedHours: 2,
          timeRuleId: null,
        },
        {
          checkIn: new Date('2024-02-04T08:00:00Z'),
          checkOut: new Date('2024-02-04T09:30:00Z'),
          workedHours: 1.5,
          timeRuleId: 4,
        },
        {
          checkIn: new Date('2024-01-31T08:00:00Z'),
          checkOut: new Date('2024-01-31T10:00:00Z'),
          workedHours: 2,
          timeRuleId: null,
        },
        {
          checkIn: new Date('2024-02-10T08:00:00Z'),
          checkOut: null,
          workedHours: null,
          timeRuleId: null,
        },
        {
          checkIn: new Date('2024-03-01T08:00:00Z'),
          checkOut: new Date('2024-03-01T10:00:00Z'),
          workedHours: 2,
          timeRuleId: null,
        },
      ],
    });
    expect(result).toEqual({
      hoursLastMonth: 2,
      hoursLastMonthDisplay: '2 h in Feb',
      hoursLastMonthOvertime: 1.5,
    });
  });
});

describe('last attendance and attendance state', () => {
  // _compute_last_attendance_id (:290-297), _compute_attendance_state (:299-303).
  const now = new Date('2024-02-05T12:00:00Z');

  test('the latest check-in at or before now wins', () => {
    expect(
      computeLastAttendanceId(
        [
          { id: 1, checkIn: new Date('2024-02-05T08:00:00Z') },
          { id: 2, checkIn: new Date('2024-02-05T13:00:00Z') },
          { id: 3, checkIn: new Date('2024-02-05T11:00:00Z') },
        ],
        now,
      ),
    ).toBe(3);
  });

  test('no attendance yet', () => {
    expect(computeLastAttendanceId([], now)).toBeNull();
  });

  test('an open last attendance means checked in', () => {
    expect(computeAttendanceState({ checkOut: null })).toBe('checked_in');
    expect(computeAttendanceState({ checkOut: new Date('2024-02-05T10:00:00Z') })).toBe(
      'checked_out',
    );
    expect(computeAttendanceState(null)).toBe('checked_out');
  });
});

describe('presence', () => {
  // _compute_presence_state (:424-443), _compute_presence_icon (:445-451).
  test('checked in is present', () => {
    expect(
      computeAttendancePresenceState({
        basePresenceState: 'out_of_working_hour',
        attendanceState: 'checked_in',
        workingNow: false,
        isInContract: false,
      }),
    ).toBe('present');
  });

  test('checked out during working hours in contract is absent', () => {
    expect(
      computeAttendancePresenceState({
        basePresenceState: 'out_of_working_hour',
        attendanceState: 'checked_out',
        workingNow: true,
        isInContract: true,
      }),
    ).toBe('absent');
  });

  test('checked out without working now keeps the base state', () => {
    expect(
      computeAttendancePresenceState({
        basePresenceState: 'out_of_working_hour',
        attendanceState: 'checked_out',
        workingNow: false,
        isInContract: true,
      }),
    ).toBe('out_of_working_hour');
  });

  test('an already present state is untouched', () => {
    expect(
      computeAttendancePresenceState({
        basePresenceState: 'present',
        attendanceState: 'checked_out',
        workingNow: true,
        isInContract: true,
      }),
    ).toBe('present');
  });

  test('the icon shows when the company controls attendance or a user exists', () => {
    expect(computePresenceIcon({ companyControlsAttendance: true, hasUser: false })).toBe(true);
    expect(computePresenceIcon({ companyControlsAttendance: false, hasUser: true })).toBe(true);
    expect(computePresenceIcon({ companyControlsAttendance: false, hasUser: false })).toBe(false);
  });
});
