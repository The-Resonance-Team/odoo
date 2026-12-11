// Pure ports of the hr.expense action plans.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   action_submit  :1408-1420 (_can_be_autovalidated :1422-1425)
//   action_approve :1427-1435
//   action_refuse  :1437-1442
//   action_pay     :1444-1448
// The plans return what the caller writes or opens; ORM writes, the wizard
// actions, mail and payment execution stay in the ORM layer.

import { checkCanApprove, checkCanRefuse } from './approval';

import type { CannotApproveReason, CannotApproveValues } from './rights';

export interface SubmitExpense {
  readonly id: bigint;
  readonly employeeId: bigint | null;
  readonly managerId: bigint | null;
  readonly employeeExpenseManagerId: bigint | null;
  readonly employeeUserId: bigint | null;
  readonly canApprove: boolean;
  /** `_get_default_responsible_for_approval()` when `manager_id` is empty. */
  readonly defaultResponsibleId: bigint | null;
}

export interface SubmitValues {
  /** `env.user.employee_id`. */
  readonly userEmployeeId: bigint | null;
  readonly expenses: readonly SubmitExpense[];
}

/** Why action_submit raises; the caller renders the Odoo message. */
export type SubmitErrorCode = 'not-permitted';

export interface SubmitManagerAssignment {
  readonly expenseId: bigint;
  readonly managerId: bigint | null;
}

export type SubmitPlan =
  | { readonly action: 'error'; readonly error: SubmitErrorCode; readonly expenseId: bigint }
  | {
      readonly action: 'submit';
      /** `manager_id` writes for the expenses without one. */
      readonly managerAssignments: readonly SubmitManagerAssignment[];
      /** Expenses whose `approval_state` becomes 'submitted'. */
      readonly submittedIds: readonly bigint[];
      /** Expenses `_do_approve` handles instead (no approver). */
      readonly autovalidatedIds: readonly bigint[];
    };

// _can_be_autovalidated (:1422-1425): no manager and no employee expense
// manager, or the manager is the employee's own user (empty == empty is True).
function canBeAutovalidated(
  managerId: bigint | null,
  employeeExpenseManagerId: bigint | null,
  employeeUserId: bigint | null,
): boolean {
  return (managerId === null && employeeExpenseManagerId === null) || managerId === employeeUserId;
}

/**
 * action_submit (:1408-1420): the submitter must be the expense's employee or
 * an approver; a missing manager takes the default responsible; expenses with
 * no approver are auto-validated instead of submitted. The source assigns
 * managers inside the permission loop, but a raise rolls the transaction back,
 * so an error returns no assignments.
 */
export function planSubmit(values: SubmitValues): SubmitPlan {
  const managers = new Map<bigint, bigint | null>();
  for (const expense of values.expenses) {
    if (values.userEmployeeId !== expense.employeeId && !expense.canApprove) {
      return { action: 'error', error: 'not-permitted', expenseId: expense.id };
    }
    managers.set(expense.id, expense.managerId ?? expense.defaultResponsibleId);
  }
  const managerAssignments: SubmitManagerAssignment[] = [];
  const submittedIds: bigint[] = [];
  const autovalidatedIds: bigint[] = [];
  for (const expense of values.expenses) {
    if (expense.managerId === null) {
      managerAssignments.push({
        expenseId: expense.id,
        managerId: managers.get(expense.id) ?? null,
      });
    }
    const managerId = managers.get(expense.id) ?? null;
    if (canBeAutovalidated(managerId, expense.employeeExpenseManagerId, expense.employeeUserId)) {
      autovalidatedIds.push(expense.id);
    } else {
      submittedIds.push(expense.id);
    }
  }
  return { action: 'submit', managerAssignments, submittedIds, autovalidatedIds };
}

export interface ApproveDuplicate {
  readonly id: bigint;
  readonly state: string | null;
}

export interface ApproveValues {
  readonly expenses: readonly CannotApproveValues[];
  /** `self.duplicate_expense_ids`, in recordset order. */
  readonly duplicates: readonly ApproveDuplicate[];
}

export type ApprovePlan =
  | { readonly action: 'error'; readonly reasons: readonly CannotApproveReason[] }
  | { readonly action: 'duplicate-wizard'; readonly expenseIds: readonly bigint[] }
  | { readonly action: 'approve' };

// The states action_approve keeps from duplicate_expense_ids.
const APPROVABLE_DUPLICATE_STATES: ReadonlySet<string> = new Set([
  'submitted',
  'approved',
  'posted',
  'paid',
  'in_payment',
]);

/**
 * action_approve (:1427-1435): the approval guard, then the duplicate wizard
 * when a duplicate is still live, else `_do_approve`.
 */
export function planApprove(values: ApproveValues): ApprovePlan {
  const reasons = checkCanApprove(values.expenses);
  if (reasons.length > 0) return { action: 'error', reasons };
  const expenseIds = values.duplicates
    .filter(
      (duplicate) => duplicate.state !== null && APPROVABLE_DUPLICATE_STATES.has(duplicate.state),
    )
    .map((duplicate) => duplicate.id);
  if (expenseIds.length > 0) return { action: 'duplicate-wizard', expenseIds };
  return { action: 'approve' };
}

export interface RefuseExpense extends CannotApproveValues {
  readonly id: bigint;
}

export type RefusePlan =
  | { readonly action: 'error'; readonly reasons: readonly CannotApproveReason[] }
  | { readonly action: 'wizard'; readonly expenseIds: readonly bigint[] };

/** action_refuse (:1437-1442): the refusal guard, then the wizard over every expense. */
export function planRefuse(expenses: readonly RefuseExpense[]): RefusePlan {
  const reasons = checkCanRefuse(expenses);
  if (reasons.length > 0) return { action: 'error', reasons };
  return { action: 'wizard', expenseIds: expenses.map((expense) => expense.id) };
}

/**
 * action_pay (:1444-1448): the payment register gets the partner bank only
 * when the move has at most one bank account; the register action itself is
 * the caller's.
 */
export function computePaymentPartnerBankId(partnerBankIds: readonly bigint[]): bigint | null {
  return partnerBankIds.length <= 1 ? (partnerBankIds[0] ?? null) : null;
}
