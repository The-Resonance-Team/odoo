// Pure ports of the hr_timesheet extension of hr.employee.
// Source: odoo-old/addons/hr_timesheet/models/hr_employee.py (pinned
// 67611077d3ee). The SQL read group, the wizard records and the action
// dictionaries stay in the caller.
//   _compute_has_timesheet                   :15-30
//   _compute_display_name                    :32-50
//   action_unlink_wizard check               :52-57
//   action_timesheet_from_employee create flag :70-74

/**
 * `_compute_has_timesheet` (:15-30): whether any analytic line of the
 * employee's origin record names a project. The EXISTS query is an input map
 * keyed by origin id; a missing origin reads as false.
 */
export function computeHasTimesheet(
  originId: bigint | null,
  hasTimesheetByOriginId: ReadonlyMap<bigint, boolean>,
): boolean {
  return originId === null ? false : (hasTimesheetByOriginId.get(originId) ?? false);
}

export interface EmployeeDisplayNameValues {
  /** The current `display_name` from the parent compute. */
  readonly displayName: string;
  /** `company_id.name`; the field is required. */
  readonly companyName: string;
  /** `user_id.id`; null when the employee has no user. */
  readonly userId: bigint | null;
  /** Counts per user among the employees of the allowed companies. */
  readonly employeeCountPerUser: ReadonlyMap<bigint, number>;
  /** `len(allowed_company_ids)`. */
  readonly allowedCompanyCount: number;
}

/**
 * `_compute_display_name` (:32-50): with a single allowed company the name is
 * unchanged; with several, an employee whose user has more than one employee
 * across them gets the company appended.
 */
export function computeEmployeeDisplayName(values: EmployeeDisplayNameValues): string {
  if (values.allowedCompanyCount <= 1) {
    return values.displayName;
  }
  const count = values.userId === null ? 0 : (values.employeeCountPerUser.get(values.userId) ?? 0);
  return count > 1 ? `${values.displayName} - ${values.companyName}` : values.displayName;
}

export interface EmployeeUnlinkValues {
  /** `env.user.has_group('hr_timesheet.group_hr_timesheet_approver')`. */
  readonly hasApproverGroup: boolean;
  /** `wizard.has_timesheet`. */
  readonly wizardHasTimesheet: boolean;
  /** `wizard.has_active_employee`. */
  readonly wizardHasActiveEmployee: boolean;
}

export const EMPLOYEE_HAS_TIMESHEET_MESSAGE = 'You cannot delete employees who have timesheets.';

/**
 * `action_unlink_wizard` (:52-57): without the approver group, an employee
 * whose timesheets exist is refused only when none of them is active; an
 * archived employee with timesheets reaches the wizard instead. Odoo raises
 * UserError; the port returns the message.
 */
export function checkEmployeeUnlinkAllowed(values: EmployeeUnlinkValues): string | null {
  return !values.hasApproverGroup && values.wizardHasTimesheet && !values.wizardHasActiveEmployee
    ? EMPLOYEE_HAS_TIMESHEET_MESSAGE
    : null;
}

/**
 * `action_timesheet_from_employee` (:70-74): the action context keeps
 * `create` unless it was disabled, and never allows creation for an archived
 * employee.
 */
export function computeTimesheetActionCreate(
  contextCreate: boolean | undefined,
  active: boolean,
): boolean {
  return (contextCreate ?? true) && active;
}
