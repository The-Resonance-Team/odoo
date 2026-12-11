import { describe, expect, test } from 'bun:test';

import { resolveCalendarEmployeeFilter } from '../index';

// Odoo 20 source:
// odoo-old/addons/hr_timesheet/models/account_analytic_line_calendar_employee.py:9-12
//   user_id default env.user, checked default True, active default True
// (the personal employee filter of the timesheet calendar view,
// views/account_analytic_line_views.xml:345).

describe('resolveCalendarEmployeeFilter (calendar employee defaults, :9-12)', () => {
  test('a missing row falls back to the current user and the true flags', () => {
    expect(resolveCalendarEmployeeFilter({}, 7n)).toEqual({
      userId: 7n,
      employeeId: null,
      checked: true,
      active: true,
    });
  });

  test('stored values win over the defaults', () => {
    expect(
      resolveCalendarEmployeeFilter(
        { userId: 1n, employeeId: 2n, checked: false, active: false },
        7n,
      ),
    ).toEqual({ userId: 1n, employeeId: 2n, checked: false, active: false });
  });

  test('each flag falls back independently', () => {
    expect(resolveCalendarEmployeeFilter({ checked: false }, 7n)).toEqual({
      userId: 7n,
      employeeId: null,
      checked: false,
      active: true,
    });
    expect(resolveCalendarEmployeeFilter({ active: false }, 7n)).toEqual({
      userId: 7n,
      employeeId: null,
      checked: true,
      active: false,
    });
  });
});
