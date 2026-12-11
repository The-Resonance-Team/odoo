// Pure ports of the hr.expense employee computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_from_employee_id          :561-565
//   _get_default_responsible_for_approval :1862-1878
//   _compute_employee_id               :876-880
// and hr_employee.py:
//   _get_expense_managers              :55-61
// The employee hierarchy search reuses addon-hr's getSubordinates
// (hr_employee.py:789-810); recordsets and sudo stay in the caller.

import { getSubordinates } from '@odoo/addon-hr';

export interface ExpenseManagerRef {
  /** `employee.expense_manager_id.id`. */
  readonly expenseManagerId: bigint | null;
  /** `employee.parent_id.user_id.id`. */
  readonly parentUserId: bigint | null;
  /** `employee.department_id.manager_id.user_id.id`. */
  readonly departmentManagerUserId: bigint | null;
}

/**
 * _get_expense_managers (hr_employee.py:55-61): the expense approver, the
 * parent's user and the department manager's user, as one recordset union
 * (order is irrelevant to the membership tests that read it).
 */
export function getExpenseManagerIds(values: ExpenseManagerRef): ReadonlySet<bigint> {
  const ids = new Set<bigint>();
  if (values.expenseManagerId !== null) ids.add(values.expenseManagerId);
  if (values.parentUserId !== null) ids.add(values.parentUserId);
  if (values.departmentManagerUserId !== null) ids.add(values.departmentManagerUserId);
  return ids;
}

export interface IsOwnExpenseValues {
  /** `employee_id.user_id.id`; null when the employee has no user. */
  readonly employeeUserId: bigint | null;
  readonly userId: bigint;
}

/**
 * _compute_is_own_expense (:379-383): the employee's user is the current
 * user (an empty many2one never equals a user recordset).
 */
export function computeIsOwnExpense(values: IsOwnExpenseValues): boolean {
  return values.employeeUserId !== null && values.employeeUserId === values.userId;
}

export interface DefaultResponsibleValues extends ExpenseManagerRef {
  readonly employeeUserId: bigint | null;
  /** `department_id.manager_id.user_id.has_groups('hr_expense.group_hr_expense_team_approver')`. */
  readonly departmentManagerHasApproverGroup: boolean;
}

// `recordset - employee.user_id`: the id unless it is the employee's own user.
function minusUserId(id: bigint | null, employeeUserId: bigint | null): bigint | null {
  return id !== null && id !== employeeUserId ? id : null;
}

/**
 * _get_default_responsible_for_approval (:1862-1878): the expense manager,
 * else the department manager when they are a team approver, else the parent's
 * user, else none. Each candidate is dropped when it is the employee's own
 * user.
 */
export function getDefaultResponsibleForApproval(values: DefaultResponsibleValues): bigint | null {
  const expenseManager = minusUserId(values.expenseManagerId, values.employeeUserId);
  if (expenseManager !== null) return expenseManager;
  const departmentManager = minusUserId(values.departmentManagerUserId, values.employeeUserId);
  if (departmentManager !== null && values.departmentManagerHasApproverGroup) {
    return departmentManager;
  }
  return values.parentUserId;
}

export interface FromEmployeeValues extends DefaultResponsibleValues {
  readonly departmentId: bigint | null;
}

export interface FromEmployeeResult {
  readonly departmentId: bigint | null;
  readonly managerId: bigint | null;
}

/** _compute_from_employee_id (:561-565): the employee's department and default approver. */
export function computeFromEmployeeId(values: FromEmployeeValues): FromEmployeeResult {
  return {
    departmentId: values.departmentId,
    managerId: getDefaultResponsibleForApproval(values),
  };
}

export interface EmployeeIdValues {
  /** `env.context.get('default_employee_id')` is set. */
  readonly hasDefaultEmployeeId: boolean;
  /** `env.user.with_company(expense.company_id).employee_id.id`. */
  readonly currentUserEmployeeId: bigint | null;
}

export interface EmployeeIdResult {
  /** False keeps the field untouched. */
  readonly assign: boolean;
  readonly employeeId: bigint | null;
}

/**
 * _compute_employee_id (:876-880): without a default in the context the
 * current user's employee in the expense company is assigned (False when the
 * user has none).
 */
export function computeEmployeeId(values: EmployeeIdValues): EmployeeIdResult {
  if (values.hasDefaultEmployeeId) return { assign: false, employeeId: null };
  return { assign: true, employeeId: values.currentUserEmployeeId };
}

export interface EmployeeIdsUnderUserValues {
  /** `env.user.employee_ids`. */
  readonly userEmployeeIds: readonly bigint[];
  /** `hr.employee.child_ids` per parent: active direct children only. */
  readonly childIdsByParentId: ReadonlyMap<bigint, readonly bigint[]>;
  /** `self.employee_id.ids`, when the search was scoped to the expenses. */
  readonly expenseEmployeeIds?: readonly bigint[];
}

/**
 * The sudo search shared by _compute_is_editable (:395-405),
 * _compute_can_reset (:962-970) and _get_cannot_approve_reason (:1672-1680):
 * employees child_of the user's employees and not in them, i.e. their
 * subordinates, optionally intersected with the expenses' employees.
 */
export function getEmployeeIdsUnderUser(values: EmployeeIdsUnderUserValues): bigint[] {
  const subordinateIds = getSubordinates({
    employeeIds: values.userEmployeeIds,
    childIdsByParentId: values.childIdsByParentId,
  });
  if (!values.expenseEmployeeIds) return subordinateIds;
  const scope = new Set(values.expenseEmployeeIds);
  return subordinateIds.filter((id) => scope.has(id));
}
