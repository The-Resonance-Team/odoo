import { describe, expect, test } from 'bun:test';

import {
  checkEmployeeUnlinkAllowed,
  computeEmployeeDisplayName,
  computeHasTimesheet,
  computeTimesheetActionCreate,
  EMPLOYEE_HAS_TIMESHEET_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/hr_employee.py
//   _compute_has_timesheet :15-30, _compute_display_name :32-50,
//   action_unlink_wizard :52-68, action_timesheet_from_employee :70-74.
// Odoo cases: hr_timesheet/tests/test_employee_delete_wizard.py
// (test_delete_employee_without_timesheet :17-26,
// test_archive_employee_with_timesheet :28-34,
// test_delete_archived_employee_with_timesheet_as_approver :36-49,
// test_delete_archived_employee_with_timesheet_without_approval_rights
// :51-58).

describe('computeHasTimesheet (_compute_has_timesheet, hr_employee.py:15-30)', () => {
  const hasTimesheet = new Map<bigint, boolean>([
    [1n, true],
    [2n, false],
  ]);

  test('reads the EXISTS result by origin id', () => {
    expect(computeHasTimesheet(1n, hasTimesheet)).toBe(true);
    expect(computeHasTimesheet(2n, hasTimesheet)).toBe(false);
  });

  test('a missing origin reads as false', () => {
    expect(computeHasTimesheet(3n, hasTimesheet)).toBe(false);
    expect(computeHasTimesheet(null, hasTimesheet)).toBe(false);
  });
});

describe('computeEmployeeDisplayName (_compute_display_name, hr_employee.py:32-50)', () => {
  const counts = new Map<bigint, number>([
    [5n, 2],
    [6n, 1],
  ]);

  test('a single allowed company leaves the name unchanged', () => {
    expect(
      computeEmployeeDisplayName({
        displayName: 'Mitchell',
        companyName: 'Company',
        userId: 5n,
        employeeCountPerUser: counts,
        allowedCompanyCount: 1,
      }),
    ).toBe('Mitchell');
  });

  test('several companies append the company when the user has several employees', () => {
    expect(
      computeEmployeeDisplayName({
        displayName: 'Mitchell',
        companyName: 'Company',
        userId: 5n,
        employeeCountPerUser: counts,
        allowedCompanyCount: 2,
      }),
    ).toBe('Mitchell - Company');
  });

  test('one employee per user keeps the name', () => {
    expect(
      computeEmployeeDisplayName({
        displayName: 'Mitchell',
        companyName: 'Company',
        userId: 6n,
        employeeCountPerUser: counts,
        allowedCompanyCount: 2,
      }),
    ).toBe('Mitchell');
  });

  test('an employee without user is never counted', () => {
    expect(
      computeEmployeeDisplayName({
        displayName: 'Mitchell',
        companyName: 'Company',
        userId: null,
        employeeCountPerUser: counts,
        allowedCompanyCount: 2,
      }),
    ).toBe('Mitchell');
  });
});

describe('checkEmployeeUnlinkAllowed (action_unlink_wizard, hr_employee.py:52-57)', () => {
  test('refuses an archived employee with timesheets without approval rights', () => {
    // test_delete_archived_employee_with_timesheet_without_approval_rights:51-58.
    expect(
      checkEmployeeUnlinkAllowed({
        hasApproverGroup: false,
        wizardHasTimesheet: true,
        wizardHasActiveEmployee: false,
      }),
    ).toBe(EMPLOYEE_HAS_TIMESHEET_MESSAGE);
  });

  test('an approver reaches the wizard', () => {
    // test_delete_archived_employee_with_timesheet_as_approver:36-49.
    expect(
      checkEmployeeUnlinkAllowed({
        hasApproverGroup: true,
        wizardHasTimesheet: true,
        wizardHasActiveEmployee: false,
      }),
    ).toBeNull();
  });

  test('an employee without timesheets is not refused', () => {
    // test_delete_employee_without_timesheet:17-26.
    expect(
      checkEmployeeUnlinkAllowed({
        hasApproverGroup: false,
        wizardHasTimesheet: false,
        wizardHasActiveEmployee: true,
      }),
    ).toBeNull();
  });

  test('an active employee with timesheets is archived, not refused', () => {
    // test_archive_employee_with_timesheet:28-34.
    expect(
      checkEmployeeUnlinkAllowed({
        hasApproverGroup: false,
        wizardHasTimesheet: true,
        wizardHasActiveEmployee: true,
      }),
    ).toBeNull();
  });
});

describe('computeTimesheetActionCreate (action_timesheet_from_employee, hr_employee.py:70-74)', () => {
  test('create defaults to true and follows the employee active flag', () => {
    expect(computeTimesheetActionCreate(undefined, true)).toBe(true);
    expect(computeTimesheetActionCreate(undefined, false)).toBe(false);
  });

  test('an explicit create flag is kept', () => {
    expect(computeTimesheetActionCreate(true, true)).toBe(true);
    expect(computeTimesheetActionCreate(false, true)).toBe(false);
  });
});
