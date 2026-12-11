import { describe, expect, test } from 'bun:test';

import {
  formatTimesheetName,
  prepareGlobalLeaveTimesheetValues,
  prepareLeaveTimesheetValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_timesheet_holidays/models/
// hr_leave.py:80-93 and resource_calendar_leaves.py:194-207.
// Odoo cases: tests/test_timesheet_holidays.py test_validate_with_timesheet
// (the line points at the company internal project and task),
// test_timesheet_time_off_including_public_holiday (one public holiday line)
// and tests/test_timesheet_global_time_off.py
// test_timesheet_creation_for_global_time_off_wo_calendar (hours per day).

describe('formatTimesheetName', () => {
  test('the index is one-based over the total', () => {
    expect(formatTimesheetName(0, 3)).toBe('Time Off (1/3)');
    expect(formatTimesheetName(2, 3)).toBe('Time Off (3/3)');
  });
});

describe('prepareLeaveTimesheetValues (hr_leave._timesheet_prepare_line_values, :80-93)', () => {
  const base = {
    index: 1,
    total: 4,
    leaveId: 9n,
    dayDate: '2022-01-25',
    workHoursCount: 8,
    employee: { id: 2n, userId: 20n },
    project: { id: 3n, accountId: 30n, companyId: 1n },
    task: { id: 4n, companyId: 1n },
  };

  test('every field follows the leave, employee, project and task', () => {
    expect(prepareLeaveTimesheetValues(base)).toEqual({
      name: 'Time Off (2/4)',
      projectId: 3n,
      taskId: 4n,
      accountId: 30n,
      unitAmount: 8,
      userId: 20n,
      date: '2022-01-25',
      holidayId: 9n,
      employeeId: 2n,
      companyId: 1n,
    });
  });

  test('the company falls back on the project when the task has none', () => {
    expect(
      prepareLeaveTimesheetValues({ ...base, task: { id: 4n, companyId: null } }).companyId,
    ).toBe(1n);
  });

  test('a missing account or user stays null', () => {
    const values = prepareLeaveTimesheetValues({
      ...base,
      employee: { id: 2n, userId: null },
      project: { id: 3n, accountId: null, companyId: null },
      task: { id: 4n, companyId: null },
    });
    expect(values.accountId).toBeNull();
    expect(values.userId).toBeNull();
    expect(values.companyId).toBeNull();
  });
});

describe('prepareGlobalLeaveTimesheetValues (resource.calendar.leaves._timesheet_prepare_line_values, :194-207)', () => {
  test('the project, task and account come from the employee company', () => {
    expect(
      prepareGlobalLeaveTimesheetValues({
        index: 0,
        total: 2,
        globalLeaveId: 7n,
        dayDate: '2021-01-04',
        workHoursCount: 8,
        employee: {
          id: 2n,
          userId: 20n,
          companyId: 1n,
          internalProjectId: 3n,
          leaveTimesheetTaskId: 4n,
          internalProjectAccountId: 30n,
        },
      }),
    ).toEqual({
      name: 'Time Off (1/2)',
      projectId: 3n,
      taskId: 4n,
      accountId: 30n,
      unitAmount: 8,
      userId: 20n,
      date: '2021-01-04',
      globalLeaveId: 7n,
      employeeId: 2n,
      companyId: 1n,
    });
  });
});
