import { describe, expect, test } from 'bun:test';

import {
  departureTimesheetClearValues,
  planEmployeeCreate,
  planEmployeeWrite,
  planFuturePublicHolidayTimesheetValues,
  selectFutureHolidayTimesheets,
} from '../index';
import type { CalendarLeave, FutureHolidayEmployee, WorkTimeCalendarEntries } from '../index';

// Odoo 20 source: odoo-old/addons/project_timesheet_holidays/models/
// hr_employee.py:11-85 and hr_employee_departure.py:7-11.
// Odoo cases cited per describe from tests/test_employee.py,
// tests/test_timesheet_global_time_off.py and tests/test_timesheet_holidays.py.

const d = (value: string): Date => new Date(value);

const employee = (
  id: bigint,
  overrides: Partial<FutureHolidayEmployee> = {},
): FutureHolidayEmployee => ({
  id,
  userId: id * 10n,
  companyId: 1n,
  internalProjectId: 3n,
  leaveTimesheetTaskId: 4n,
  internalProjectAccountId: 30n,
  active: true,
  resourceCalendarId: 10n,
  ...overrides,
});

const holiday = (id: bigint, from: string, to: string): CalendarLeave => ({
  id,
  dateFrom: d(from),
  dateTo: d(to),
});

describe('planEmployeeWrite (hr_employee.write, :23-44)', () => {
  // Odoo cases: test_write_employee,
  // test_timesheet_creation_and_deletion_on_employee_archive.
  const employees = [
    { id: 1n, active: false },
    { id: 2n, active: true },
  ];

  test('archiving deletes the future holiday timesheets', () => {
    expect(
      planEmployeeWrite({ vals: { active: false }, employees, salarySimulation: false }),
    ).toEqual({
      skip: false,
      deleteFuture: true,
      regenerateEmployeeIds: [],
    });
  });

  test('unarchiving regenerates for the employees that were inactive only', () => {
    expect(
      planEmployeeWrite({ vals: { active: true }, employees, salarySimulation: false }),
    ).toEqual({
      skip: false,
      deleteFuture: false,
      regenerateEmployeeIds: [1n],
    });
  });

  test('a calendar change deletes then regenerates every employee', () => {
    expect(
      planEmployeeWrite({ vals: { resourceCalendarId: true }, employees, salarySimulation: false }),
    ).toEqual({ skip: false, deleteFuture: true, regenerateEmployeeIds: [1n, 2n] });
  });

  test('another write plans nothing', () => {
    expect(planEmployeeWrite({ vals: {}, employees, salarySimulation: false })).toEqual({
      skip: false,
      deleteFuture: false,
      regenerateEmployeeIds: [],
    });
  });

  test('a salary simulation skips the handling', () => {
    expect(
      planEmployeeWrite({ vals: { active: false }, employees, salarySimulation: true }),
    ).toEqual({ skip: true, deleteFuture: false, regenerateEmployeeIds: [] });
  });
});

describe('planEmployeeCreate (hr_employee.create, :11-21)', () => {
  test('every created employee gets future holiday timesheets, except in a salary simulation', () => {
    const employees = [
      { id: 1n, active: true },
      { id: 2n, active: true },
    ];
    expect(planEmployeeCreate({ salarySimulation: false, employees })).toEqual([1n, 2n]);
    expect(planEmployeeCreate({ salarySimulation: true, employees })).toEqual([]);
  });
});

describe('selectFutureHolidayTimesheets (_delete_future_public_holidays_timesheets, :46-49)', () => {
  // Odoo case: test_archive_employee_timesheet_with_leave.
  test('only the public holiday lines of the employees from today on', () => {
    expect(
      selectFutureHolidayTimesheets({
        today: '2022-01-01',
        employeeIds: [1n],
        lines: [
          { id: 10n, globalLeaveId: 100n, date: '2022-01-02', employeeId: 1n },
          { id: 11n, globalLeaveId: 100n, date: '2021-12-31', employeeId: 1n },
          { id: 12n, globalLeaveId: null, date: '2022-01-02', employeeId: 1n },
          { id: 13n, globalLeaveId: 100n, date: '2022-01-02', employeeId: 2n },
        ],
      }),
    ).toEqual([10n]);
  });
});

describe('planFuturePublicHolidayTimesheetValues (_create_future_public_holidays_timesheets, :51-85)', () => {
  // Odoo cases: test_create_employee,
  // test_timesheet_creation_and_deletion_on_employee_archive.
  const calendarLeaves = new Map([
    [
      10n,
      [
        holiday(100n, '2021-01-04T07:00:00Z', '2021-01-04T18:00:00Z'),
        holiday(101n, '2020-12-01T07:00:00Z', '2020-12-01T18:00:00Z'),
      ],
    ],
  ]);
  const companyLeaves = new Map([
    [1n, [holiday(200n, '2021-01-05T07:00:00Z', '2021-01-05T18:00:00Z')]],
    [2n, [holiday(300n, '2021-01-06T07:00:00Z', '2021-01-06T18:00:00Z')]],
  ]);
  const workTime = (
    entries: readonly (readonly [bigint, readonly (readonly [string, number])[]])[],
  ): WorkTimeCalendarEntries =>
    new Map(
      entries.map(
        ([leaveId, days]) =>
          [
            leaveId,
            new Map<bigint | null, readonly (readonly [string, number])[]>([[null, days]]),
          ] as const,
      ),
    );

  test('active employees get the future calendar and company leaves', () => {
    const values = planFuturePublicHolidayTimesheetValues({
      employees: [employee(1n), employee(2n, { active: false })],
      calendarGlobalLeaves: calendarLeaves,
      companyGlobalLeaves: companyLeaves,
      today: d('2021-01-01T00:00:00Z'),
      workTimePerDay: (_calendarId, leaves) =>
        workTime(
          leaves.map((leave) => [
            leave.id,
            [[leave.dateFrom.toISOString().slice(0, 10), 8]] as const,
          ]),
        ),
    });
    expect(values.map((value) => value.globalLeaveId)).toEqual([100n, 200n]);
    expect(values.map((value) => value.employeeId)).toEqual([1n, 1n]);
    expect(values.every((value) => value.projectId === 3n && value.taskId === 4n)).toBe(true);
  });

  test('the work hours are computed once per (calendar, company)', () => {
    const calls: string[] = [];
    planFuturePublicHolidayTimesheetValues({
      employees: [employee(1n), employee(2n), employee(3n, { companyId: 2n })],
      calendarGlobalLeaves: calendarLeaves,
      companyGlobalLeaves: companyLeaves,
      today: d('2021-01-01T00:00:00Z'),
      workTimePerDay: (calendarId, leaves) => {
        calls.push(`${calendarId}:${leaves.map((leave) => leave.id).join(',')}`);
        return workTime(leaves.map((leave) => [leave.id, []] as const));
      },
    });
    // Company 1 shares one computation between its two employees; company 2
    // has its own company-wide leaves.
    expect(calls).toEqual(['10:100,200', '10:100,300']);
  });

  test('a past calendar leave is not generated', () => {
    const values = planFuturePublicHolidayTimesheetValues({
      employees: [employee(1n)],
      calendarGlobalLeaves: calendarLeaves,
      companyGlobalLeaves: new Map(),
      today: d('2021-01-01T00:00:00Z'),
      workTimePerDay: (_calendarId, leaves) =>
        workTime(leaves.map((leave) => [leave.id, [['2021-01-04', 8]]] as const)),
    });
    expect(values.map((value) => value.globalLeaveId)).toEqual([100n]);
  });

  test('an employee without calendar gets no values', () => {
    expect(
      planFuturePublicHolidayTimesheetValues({
        employees: [employee(1n, { resourceCalendarId: null })],
        calendarGlobalLeaves: calendarLeaves,
        companyGlobalLeaves: companyLeaves,
        today: d('2021-01-01T00:00:00Z'),
        workTimePerDay: () => new Map(),
      }),
    ).toEqual([]);
  });
});

describe('departureTimesheetClearValues (hr_employee_departure.action_register, :7-11)', () => {
  test('the leave links are cleared before the base registration', () => {
    expect(departureTimesheetClearValues()).toEqual({ holidayId: null, globalLeaveId: null });
  });
});
