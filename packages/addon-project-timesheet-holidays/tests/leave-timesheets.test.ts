import { describe, expect, test } from 'bun:test';

import {
  computeSingleDayFlexibleHours,
  getLeaveDateRange,
  getMissingGlobalLeaveSearchDomain,
  planLeaveTimesheetValues,
  planLeaveWorkHours,
  planZeroDayTimesheetRemoval,
  shouldGenerateLeaveTimesheets,
} from '../index';
import type { LeaveWorkPlanInput, LeaveWorkPlanLeave } from '../index';

// Odoo 20 source: odoo-old/addons/project_timesheet_holidays/models/hr_leave.py:17-78,
// :95-109 and :144-153.
// Odoo cases cited per describe from tests/test_timesheet_holidays.py and
// tests/test_employee.py.

const d = (value: string): Date => new Date(value);

const leave = (overrides: Partial<LeaveWorkPlanLeave> = {}): LeaveWorkPlanLeave => ({
  id: 1n,
  dateFrom: d('2022-01-24T07:00:00Z'),
  dateTo: d('2022-01-24T18:00:00Z'),
  requestUnit: 'day',
  requestHourFrom: 0,
  requestHourTo: 0,
  requestDateFrom: '2022-01-24',
  requestDateTo: '2022-01-24',
  requestDateFromPeriod: null,
  requestDateToPeriod: null,
  ...overrides,
});

const planInput = (overrides: Partial<LeaveWorkPlanInput> = {}): LeaveWorkPlanInput => ({
  leave: leave(),
  tz: 'UTC',
  version: { fullyFlexible: false, flexible: false, hoursPerDay: 8 },
  mappedCalendarLeaveId: null,
  ignoredCalendarLeaveIds: [],
  ...overrides,
});

describe('shouldGenerateLeaveTimesheets (_generate_timesheets guard, :24-35)', () => {
  // Odoo cases: test_validate_worked_leave, test_timesheet_inactive_employee.
  const base = {
    employeeActive: true,
    hasEmployee: true,
    projectId: 3n,
    taskId: 4n,
    countAs: 'absence',
  };

  test('an active employee with a project, a task and a non working time type generates', () => {
    expect(shouldGenerateLeaveTimesheets(base)).toBe(true);
  });

  test('a working time type generates nothing', () => {
    expect(shouldGenerateLeaveTimesheets({ ...base, countAs: 'working_time' })).toBe(false);
  });

  test('an inactive employee or a missing employee/project/task generates nothing', () => {
    expect(shouldGenerateLeaveTimesheets({ ...base, employeeActive: false })).toBe(false);
    expect(shouldGenerateLeaveTimesheets({ ...base, hasEmployee: false })).toBe(false);
    expect(shouldGenerateLeaveTimesheets({ ...base, projectId: null })).toBe(false);
    expect(shouldGenerateLeaveTimesheets({ ...base, taskId: null })).toBe(false);
  });
});

describe('computeSingleDayFlexibleHours (:46-54)', () => {
  // Odoo cases: test_timesheet_timeoff_flexible_employee,
  // test_one_day_timesheet_timeoff_flexible_employee and
  // test_timesheet_generation_for_flexible_employee_with_half_day_time_off_type.
  const base = {
    requestUnit: 'day' as const,
    requestHourFrom: 0,
    requestHourTo: 0,
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    hoursPerDay: 8,
  };

  test('an hour request keeps its explicit hours', () => {
    expect(
      computeSingleDayFlexibleHours({
        ...base,
        requestUnit: 'hour',
        requestHourFrom: 9,
        requestHourTo: 12,
      }),
    ).toBe(3);
  });

  test('a half day with equal periods is half the day', () => {
    expect(
      computeSingleDayFlexibleHours({
        ...base,
        requestUnit: 'half_day',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'am',
      }),
    ).toBe(4);
  });

  test('a half day with different periods or any other day is a full day', () => {
    expect(
      computeSingleDayFlexibleHours({
        ...base,
        requestUnit: 'half_day',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
      }),
    ).toBe(8);
    expect(computeSingleDayFlexibleHours(base)).toBe(8);
  });

  test('the hours come from the version calendar', () => {
    expect(computeSingleDayFlexibleHours({ ...base, hoursPerDay: 10 })).toBe(10);
  });
});

describe('planLeaveWorkHours (:37-68)', () => {
  // Odoo cases: test_timeoff_validation_fully_flexible_employee,
  // test_one_day_timesheet_timeoff_flexible_employee,
  // test_timesheet_generation_with_past_contract_timeoff.
  test('a fully flexible version is skipped', () => {
    expect(
      planLeaveWorkHours(
        planInput({ version: { fullyFlexible: true, flexible: false, hoursPerDay: 8 } }),
      ),
    ).toEqual({ kind: 'skip', reason: 'fully-flexible' });
  });

  test('no employee timezone is skipped', () => {
    expect(planLeaveWorkHours(planInput({ tz: null }))).toEqual({
      kind: 'skip',
      reason: 'no-timezone',
    });
  });

  test('a flexible single day uses the request-day hours', () => {
    expect(
      planLeaveWorkHours(
        planInput({
          leave: leave({
            dateFrom: d('2025-07-12T00:00:00Z'),
            dateTo: d('2025-07-12T23:59:59Z'),
          }),
          version: { fullyFlexible: false, flexible: true, hoursPerDay: 10 },
        }),
      ),
    ).toEqual({ kind: 'single-day', day: '2025-07-12', hours: 10 });
  });

  test('a day request spans the request days at full-day bounds in the timezone', () => {
    const plan = planLeaveWorkHours(
      planInput({
        leave: leave({ requestDateFrom: '2022-01-24', requestDateTo: '2022-01-28' }),
      }),
    );
    expect(plan).toEqual({
      kind: 'range',
      dateFrom: d('2022-01-24T00:00:00.000Z'),
      dateTo: d('2022-01-28T23:59:59.999Z'),
      ignoredCalendarLeaveIds: [],
    });
  });

  test('the day bounds are the employee timezone wall clock, not UTC', () => {
    const plan = planLeaveWorkHours(
      planInput({
        tz: 'Asia/Tokyo',
        leave: leave({ requestDateFrom: '2022-01-24', requestDateTo: '2022-01-24' }),
      }),
    );
    expect(plan).toMatchObject({
      kind: 'range',
      dateFrom: d('2022-01-23T15:00:00.000Z'),
      dateTo: d('2022-01-24T14:59:59.999Z'),
    });
  });

  test('a non-day request keeps the leave dates', () => {
    const from = d('2022-01-24T09:00:00Z');
    const to = d('2022-01-24T12:00:00Z');
    expect(
      planLeaveWorkHours(
        planInput({ leave: leave({ requestUnit: 'hour', dateFrom: from, dateTo: to }) }),
      ),
    ).toEqual({ kind: 'range', dateFrom: from, dateTo: to, ignoredCalendarLeaveIds: [] });
  });

  test('the calendar leave linked to the leave joins the ignored ones', () => {
    expect(
      planLeaveWorkHours(planInput({ mappedCalendarLeaveId: 77n, ignoredCalendarLeaveIds: [55n] })),
    ).toMatchObject({ kind: 'range', ignoredCalendarLeaveIds: [55n, 77n] });
  });
});

describe('planLeaveTimesheetValues (:69-70)', () => {
  test('one numbered line per worked day', () => {
    const values = planLeaveTimesheetValues({
      leaveId: 9n,
      employee: { id: 2n, userId: 20n },
      project: { id: 3n, accountId: 30n, companyId: 1n },
      task: { id: 4n, companyId: 1n },
      workHoursData: [
        ['2022-01-24', 8],
        ['2022-01-25', 7.5],
      ],
    });
    expect(values.map((value) => value.name)).toEqual(['Time Off (1/2)', 'Time Off (2/2)']);
    expect(values.map((value) => value.unitAmount)).toEqual([8, 7.5]);
    expect(values.every((value) => value.holidayId === 9n)).toBe(true);
  });

  test('no worked day gives no line', () => {
    expect(
      planLeaveTimesheetValues({
        leaveId: 9n,
        employee: { id: 2n, userId: null },
        project: { id: 3n, accountId: null, companyId: null },
        task: { id: 4n, companyId: null },
        workHoursData: [],
      }),
    ).toEqual([]);
  });
});

describe('planZeroDayTimesheetRemoval (write, :144-153)', () => {
  test('a leave rewritten to zero days drops its timesheets', () => {
    expect(
      planZeroDayTimesheetRemoval([
        { numberOfDays: 0, timesheetIds: [1n, 2n] },
        { numberOfDays: 2, timesheetIds: [3n] },
        { numberOfDays: 0, timesheetIds: [] },
      ]),
    ).toEqual([1n, 2n]);
  });
});

describe('getLeaveDateRange and getMissingGlobalLeaveSearchDomain (:95-109)', () => {
  test('the window is the min date_from and max date_to', () => {
    expect(
      getLeaveDateRange([
        { dateFrom: d('2022-01-05T08:00:00Z'), dateTo: d('2022-01-05T17:00:00Z') },
        { dateFrom: d('2022-01-03T08:00:00Z'), dateTo: d('2022-01-07T17:00:00Z') },
      ]),
    ).toEqual({ minDate: d('2022-01-03T08:00:00Z'), maxDate: d('2022-01-07T17:00:00Z') });
    expect(getLeaveDateRange([])).toBeNull();
  });

  test('the search domain keeps the company-wide holidays of configured companies', () => {
    const range = { minDate: d('2022-01-03T00:00:00Z'), maxDate: d('2022-01-07T00:00:00Z') };
    expect(getMissingGlobalLeaveSearchDomain(range)).toEqual([
      ['resource_id', '=', false],
      ['date_to', '>=', range.minDate],
      ['date_from', '<=', range.maxDate],
      ['company_id.internal_project_id', '!=', false],
      ['company_id.leave_timesheet_task_id', '!=', false],
    ]);
  });
});
