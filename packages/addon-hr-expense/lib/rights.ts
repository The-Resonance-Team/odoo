// Pure ports of the hr.expense security computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_is_editable        :385-447
//   _compute_can_reset          :956-981
//   _compute_can_edit_account   :983-990
//   _compute_can_approve        :992-996
//   _get_cannot_approve_reason  :1659-1714
// Group membership, `env.su`, the valid companies and the sudo searches are
// inputs; this package never reads an environment.

import { getExpenseManagerIds } from './employee';

/** The user groups and context the security methods read. */
export interface ExpenseUserGroups {
  /** `user.has_group('hr_expense.group_hr_expense_team_approver')`. */
  readonly hasTeamApproverGroup: boolean;
  /** `user.has_group('hr_expense.group_hr_expense_user')`. */
  readonly hasUserGroup: boolean;
  /** `user.has_group('hr_expense.group_hr_expense_manager')`. */
  readonly hasManagerGroup: boolean;
  /** `user.has_group('account.group_account_invoice')`. */
  readonly hasAccountInvoiceGroup: boolean;
  /** `env.su`. */
  readonly isSuperuser: boolean;
  readonly userId: bigint;
  /** `env.companies.ids`. */
  readonly validCompanyIds: readonly bigint[];
}

function isHrAdmin(values: ExpenseUserGroups): boolean {
  return values.hasManagerGroup || values.isSuperuser;
}

export interface IsEditableValues extends ExpenseUserGroups {
  readonly companyId: bigint | null;
  readonly state: string | null;
  readonly accountMoveState: string | null;
  readonly isOwnExpense: boolean;
  readonly employeeId: bigint | null;
  readonly managerId: bigint | null;
  readonly employeeExpenseManagerId: bigint | null;
  readonly employeeParentUserId: bigint | null;
  readonly employeeDepartmentManagerUserId: bigint | null;
  /** The subordinates of the user's employees among the expenses' employees. */
  readonly employeeIdsUnderUser: readonly bigint[];
}

/**
 * _compute_is_editable (:385-447): no company or a closed/posted expense locks
 * the field (unless superuser); HR admins always edit; anyone edits their own
 * draft (or an employee-less draft); otherwise a designated or approver
 * manager edits someone else's expense.
 */
export function computeIsEditable(values: IsEditableValues): boolean {
  const openState =
    values.state === 'draft' || values.state === 'submitted' || values.state === 'approved';
  if (
    values.companyId === null ||
    ((!openState || values.accountMoveState === 'posted') && !values.isSuperuser)
  ) {
    return false;
  }
  if (isHrAdmin(values)) return true;
  if ((values.isOwnExpense || values.employeeId === null) && values.state === 'draft') {
    return true;
  }
  const managers = new Set(
    getExpenseManagerIds({
      expenseManagerId: values.employeeExpenseManagerId,
      parentUserId: values.employeeParentUserId,
      departmentManagerUserId: values.employeeDepartmentManagerUserId,
    }),
  );
  if (values.managerId !== null) managers.add(values.managerId);
  if (values.hasUserGroup) managers.add(values.userId);
  if (values.employeeId !== null && values.employeeIdsUnderUser.includes(values.employeeId)) {
    managers.add(values.userId);
  }
  return !values.isOwnExpense && managers.has(values.userId);
}

export interface CanResetValues extends ExpenseUserGroups {
  readonly companyId: bigint | null;
  readonly state: string | null;
  readonly employeeId: bigint | null;
  readonly employeeExpenseManagerId: bigint | null;
  readonly employeeUserId: bigint | null;
  readonly employeeIdsUnderUser: readonly bigint[];
}

/**
 * _compute_can_reset (:956-981): the expense is in a valid company and the
 * user is an all approver (`has_groups` is AND), manages one of its employees,
 * is the employee's expense manager, or owns a draft/submitted expense.
 */
export function computeCanReset(values: CanResetValues): boolean {
  if (values.companyId === null || !values.validCompanyIds.includes(values.companyId)) {
    return false;
  }
  const isAllApprover = (values.hasUserGroup && values.hasManagerGroup) || values.isSuperuser;
  return (
    isAllApprover ||
    (values.employeeId !== null && values.employeeIdsUnderUser.includes(values.employeeId)) ||
    (values.employeeExpenseManagerId !== null &&
      values.employeeExpenseManagerId === values.userId) ||
    ((values.state === 'draft' || values.state === 'submitted') &&
      values.employeeUserId === values.userId)
  );
}

export interface CanEditAccountValues {
  readonly hasAccountInvoiceGroup: boolean;
  readonly state: string | null;
  readonly accountMoveState: string | null;
}

/** _compute_can_edit_account (:983-990): an invoicing user edits an approved expense without a posted move. */
export function computeCanEditAccount(values: CanEditAccountValues): boolean {
  if (!values.hasAccountInvoiceGroup) return false;
  return values.state === 'approved' && values.accountMoveState !== 'posted';
}

/** Why _get_cannot_approve_reason refuses; the caller renders the Odoo message. */
export type CannotApproveReason =
  | 'company'
  | 'not-team-approver'
  | 'own-expense'
  | 'not-your-department';

export interface CannotApproveValues extends ExpenseUserGroups {
  readonly companyId: bigint | null;
  readonly employeeId: bigint | null;
  readonly employeeUserId: bigint | null;
  readonly employeeExpenseManagerId: bigint | null;
  readonly employeeParentUserId: bigint | null;
  readonly employeeDepartmentManagerUserId: bigint | null;
  readonly managerId: bigint | null;
  readonly employeeIdsUnderUser: readonly bigint[];
}

/**
 * _get_cannot_approve_reason (:1659-1714), as a reason code (the source
 * returns a translated message with the expense name): the company must be
 * one of the user's, the user must be a team approver of the employee, and a
 * non-admin cannot approve their own expense or one outside their
 * department unless they are an approver.
 */
export function getCannotApproveReason(values: CannotApproveValues): CannotApproveReason | null {
  const isTeamApprover = values.hasTeamApproverGroup || values.isSuperuser;
  const isApprover = values.hasUserGroup || values.isSuperuser;
  const isHrAdminUser = values.hasManagerGroup || values.isSuperuser;
  if (values.companyId === null || !values.validCompanyIds.includes(values.companyId)) {
    return 'company';
  }
  const isExpenseTeamApprover =
    isTeamApprover ||
    (values.employeeId !== null && values.employeeIdsUnderUser.includes(values.employeeId)) ||
    (values.employeeExpenseManagerId !== null && values.employeeExpenseManagerId === values.userId);
  if (!isExpenseTeamApprover) return 'not-team-approver';
  if (!isHrAdminUser) {
    const managers = new Set(
      getExpenseManagerIds({
        expenseManagerId: values.employeeExpenseManagerId,
        parentUserId: values.employeeParentUserId,
        departmentManagerUserId: values.employeeDepartmentManagerUserId,
      }),
    );
    if (values.managerId !== null) managers.add(values.managerId);
    if (values.employeeId !== null && values.employeeIdsUnderUser.includes(values.employeeId)) {
      managers.add(values.userId);
    }
    if (values.employeeUserId === values.userId) return 'own-expense';
    if (!managers.has(values.userId) && !isApprover) return 'not-your-department';
  }
  return null;
}

/** _compute_can_approve (:992-996): no cannot-approve reason. */
export function computeCanApprove(values: CannotApproveValues): boolean {
  return getCannotApproveReason(values) === null;
}
