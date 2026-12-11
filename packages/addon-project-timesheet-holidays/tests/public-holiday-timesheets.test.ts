import { describe, expect, test } from 'bun:test';

import {
  getTimesheetCompanyIds,
  getWorkHoursDateRange,
  planCalendarGlobalLeaveTimesheetValues,
  planPublicHolidayTimesheetValues,
  shouldGenerateGlobalLeaveTimesheets,
} from '../index';
import type { GlobalLeaveEmployeeRef, PublicHolidayEmployeeRef, WorkTimePerDay } from '../index';

// Odoo 20 source:
// odoo-old/addons/project_timesheet_holidays/models/resource_calendar_leaves.py:121-246.
// Odoo cases cited per describe from tests/test_timesheet_global_time_off.py and
// tests/test_timesheet_holidays.py.

const employee = (
  id: bigint,
  overrides: Partial<GlobalLeaveEmployeeRef> = {},
): GlobalLeaveEmployeeRef => ({
  id,
  userId: id * 10n,
  companyId: 1n,
  internalProjectId: 3n,
  leaveTimesheetTaskId: 4n,
  internalProjectAccountId: 30n,
  ...overrides,
});

/** One calendar/leave/resource entry of the work hours data. */
function workTime(
  entries: readonly (readonly [
    calendarId: bigint,
    leaveId: bigint,
    days: readonly (readonly [string, number])[],
  ])[],
): WorkTimePerDay {
  const result = new Map<
    bigint,
    Map<bigint, Map<bigint | null, readonly (readonly [string, number])[]>>
  >();
  for (const [calendarId, leaveId, days] of entries) {
    let byLeave = result.get(calendarId);
    if (!byLeave) {
      byLeave = new Map();
      result.set(calendarId, byLeave);
    }
    byLeave.set(leaveId, new Map([[null, days]]));
  }
  return result;
}

describe('shouldGenerateGlobalLeaveTimesheets (_generate_timesheeets, :209-212)', () => {
  // Odoo cases: test_timesheet_creation_and_deletion_for_time_off,
  // test_create_employee (a resource-specific leave creates nothing).
  const base = { resourceId: null, internalProjectId: 3n, leaveTimesheetTaskId: 4n };

  test('a company-wide leave of a configured company generates', () => {
    expect(shouldGenerateGlobalLeaveTimesheets(base)).toBe(true);
  });

  test('a resource-specific leave generates nothing', () => {
    expect(shouldGenerateGlobalLeaveTimesheets({ ...base, resourceId: 5n })).toBe(false);
  });

  test('a company without internal project or time off task generates nothing', () => {
    expect(shouldGenerateGlobalLeaveTimesheets({ ...base, internalProjectId: null })).toBe(false);
    expect(shouldGenerateGlobalLeaveTimesheets({ ...base, leaveTimesheetTaskId: null })).toBe(
      false,
    );
  });
});

describe('getTimesheetCompanyIds (:129)', () => {
  test('the leaves companies win, else the allowed companies', () => {
    expect(getTimesheetCompanyIds({ leaveCompanyIds: [2n], allowedCompanyIds: [1n, 2n] })).toEqual([
      2n,
    ]);
    expect(getTimesheetCompanyIds({ leaveCompanyIds: [], allowedCompanyIds: [1n, 2n] })).toEqual([
      1n,
      2n,
    ]);
  });
});

describe('getWorkHoursDateRange (:140-150)', () => {
  test('the min and max day', () => {
    expect(
      getWorkHoursDateRange(
        workTime([
          [
            1n,
            10n,
            [
              ['2021-01-04', 8],
              ['2021-01-06', 8],
            ],
          ],
        ]),
      ),
    ).toEqual({ minDate: '2021-01-04', maxDate: '2021-01-06' });
  });

  test('the elif stops updating the max once a day is below the min', () => {
    // First day becomes min and max, the second is below the min so the max
    // branch is never reached: this is Odoo's branch order.
    expect(
      getWorkHoursDateRange(
        workTime([
          [
            1n,
            10n,
            [
              ['2021-01-06', 8],
              ['2021-01-04', 8],
            ],
          ],
        ]),
      ),
    ).toEqual({ minDate: '2021-01-04', maxDate: '2021-01-06' });
    expect(
      getWorkHoursDateRange(
        workTime([
          [
            1n,
            10n,
            [
              ['2021-01-04', 8],
              ['2021-01-06', 8],
            ],
          ],
        ]),
      ),
    ).toEqual({ minDate: '2021-01-04', maxDate: '2021-01-06' });
  });

  test('no day gives null', () => {
    expect(getWorkHoursDateRange(new Map())).toBeNull();
  });
});

describe('planCalendarGlobalLeaveTimesheetValues (_timesheet_create_lines, :121-192)', () => {
  // Odoo cases: test_timesheet_creation_and_deletion_for_time_off (5 days for
  // each full-time employee, none for the part-time one),
  // test_timesheet_time_off_including_public_holiday (the public holiday line
  // is skipped when a leave already covers the day).
  const employeesByCalendar = new Map([
    [10n, [employee(1n)]],
    [20n, [employee(2n)]],
  ]);

  test('a calendar leave only generates for its calendar employees', () => {
    const values = planCalendarGlobalLeaveTimesheetValues({
      leaves: [{ id: 100n, calendarId: 10n }],
      employeesByCalendar,
      workHoursData: workTime([
        [
          10n,
          100n,
          [
            ['2021-01-04', 8],
            ['2021-01-05', 8],
          ],
        ],
        [
          20n,
          100n,
          [
            ['2021-01-04', 8],
            ['2021-01-05', 8],
          ],
        ],
      ]),
      holidaysByEmployee: new Map(),
    });
    expect(values.map((value) => value.employeeId)).toEqual([1n, 1n]);
    expect(values.map((value) => value.name)).toEqual(['Time Off (1/2)', 'Time Off (2/2)']);
  });

  test('a company-wide leave generates for every calendar with employees', () => {
    const values = planCalendarGlobalLeaveTimesheetValues({
      leaves: [{ id: 100n, calendarId: null }],
      employeesByCalendar,
      workHoursData: workTime([
        [10n, 100n, [['2021-01-04', 8]]],
        [20n, 100n, [['2021-01-04', 6]]],
      ]),
      holidaysByEmployee: new Map(),
    });
    expect(values.map((value) => [value.employeeId, value.unitAmount])).toEqual([
      [1n, 8],
      [2n, 6],
    ]);
  });

  test('a validated time off covering the day skips it, keeping the numbering', () => {
    const values = planCalendarGlobalLeaveTimesheetValues({
      leaves: [{ id: 100n, calendarId: 10n }],
      employeesByCalendar,
      workHoursData: workTime([
        [
          10n,
          100n,
          [
            ['2021-01-04', 8],
            ['2021-01-05', 8],
            ['2021-01-06', 8],
          ],
        ],
      ]),
      holidaysByEmployee: new Map([[1n, [['2021-01-04', '2021-01-05']]]]),
    });
    expect(values.map((value) => value.name)).toEqual(['Time Off (3/3)']);
    expect(values.map((value) => value.date)).toEqual(['2021-01-06']);
  });
});

describe('planPublicHolidayTimesheetValues (_generate_public_time_off_timesheets, :214-246)', () => {
  // Odoo cases: test_timesheet_creation_and_deletion_for_calendar_set_and_remove,
  // test_global_time_off_timesheet_creation_after_leave_refusal.
  const publicEmployee = (id: bigint, calendarId: bigint): PublicHolidayEmployeeRef => ({
    ...employee(id),
    resourceCalendarId: calendarId,
  });

  test('a calendar holiday only applies to the employees of that calendar', () => {
    const values = planPublicHolidayTimesheetValues({
      leaves: [{ id: 100n, calendarId: 10n }],
      employees: [publicEmployee(1n, 10n), publicEmployee(2n, 20n)],
      workHoursData: workTime([
        [10n, 100n, [['2021-01-04', 8]]],
        [20n, 100n, [['2021-01-04', 6]]],
      ]),
      timesheetDatesByEmployee: new Map(),
    });
    expect(values.map((value) => [value.employeeId, value.unitAmount])).toEqual([[1n, 8]]);
  });

  test('a company-wide holiday uses each employee calendar', () => {
    const values = planPublicHolidayTimesheetValues({
      leaves: [{ id: 100n, calendarId: null }],
      employees: [publicEmployee(1n, 10n), publicEmployee(2n, 20n)],
      workHoursData: workTime([
        [10n, 100n, [['2021-01-04', 8]]],
        [20n, 100n, [['2021-01-04', 6]]],
      ]),
      timesheetDatesByEmployee: new Map(),
    });
    expect(values.map((value) => [value.employeeId, value.unitAmount])).toEqual([
      [1n, 8],
      [2n, 6],
    ]);
  });

  test('a day that already has a public holiday timesheet is skipped', () => {
    const values = planPublicHolidayTimesheetValues({
      leaves: [{ id: 100n, calendarId: 10n }],
      employees: [publicEmployee(1n, 10n)],
      workHoursData: workTime([
        [
          10n,
          100n,
          [
            ['2021-01-04', 8],
            ['2021-01-05', 8],
          ],
        ],
      ]),
      timesheetDatesByEmployee: new Map([[1n, ['2021-01-04']]]),
    });
    expect(values.map((value) => value.date)).toEqual(['2021-01-05']);
  });
});
