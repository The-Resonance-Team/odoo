// Pure port of the account.analytic.line.calendar.employee defaults.
// Source: odoo-old/addons/hr_timesheet/models/account_analytic_line_calendar_employee.py:4-12.
// The model is the personal employee filter of the timesheet calendar view
// (views/account_analytic_line_views.xml:345): user_id defaults to the
// current user (:9), employee_id has no default (:10), checked defaults to
// true (:11) and active defaults to true (:12).

export interface CalendarEmployeeFilterValues {
  readonly userId?: bigint | null;
  readonly employeeId?: bigint | null;
  readonly checked?: boolean | null;
  readonly active?: boolean | null;
}

export interface CalendarEmployeeFilter {
  readonly userId: bigint;
  readonly employeeId: bigint | null;
  readonly checked: boolean;
  readonly active: boolean;
}

/**
 * Resolves a filter row to its stored values: a missing user falls back to
 * the current user and a missing checked/active flag to true, the Odoo field
 * defaults. An explicit false is kept: defaults apply only when the value is
 * absent.
 */
export function resolveCalendarEmployeeFilter(
  values: CalendarEmployeeFilterValues,
  currentUserId: bigint,
): CalendarEmployeeFilter {
  return {
    userId: values.userId ?? currentUserId,
    employeeId: values.employeeId ?? null,
    checked: values.checked ?? true,
    active: values.active ?? true,
  };
}
