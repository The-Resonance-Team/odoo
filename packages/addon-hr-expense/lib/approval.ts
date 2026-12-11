// Pure ports of the hr.expense approval checks and state writes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _check_can_approve        :1653-1657
//   _check_can_refuse         :1710-1713
//   _check_can_reset_approval :1715-1719
//   _check_can_create_move    :1721-1726
//   _do_approve               :1728-1737
//   _do_reset_approval        :1818-1820
//   _do_refuse                :1822-1839
// The checks return reason codes instead of raising; the writes become values
// the caller applies. Mail, activities and move creation stay in the ORM
// layer.

import {
  getCannotApproveReason,
  type CannotApproveReason,
  type CannotApproveValues,
} from './rights';

/** `approval_state` selection. */
export type ApprovalState = 'submitted' | 'approved' | 'refused';

/**
 * _check_can_approve (:1653-1657): every record must be approvable. Returns
 * the reasons in recordset order, as the source joins their messages.
 */
export function checkCanApprove(expenses: readonly CannotApproveValues[]): CannotApproveReason[] {
  const reasons: CannotApproveReason[] = [];
  for (const expense of expenses) {
    const reason = getCannotApproveReason(expense);
    if (reason !== null) reasons.push(reason);
  }
  return reasons;
}

/** _check_can_refuse (:1710-1713): the same reasons as approval, with another message. */
export function checkCanRefuse(expenses: readonly CannotApproveValues[]): CannotApproveReason[] {
  return checkCanApprove(expenses);
}

/** Why _check_can_reset_approval refuses; the caller renders the Odoo message. */
export type ResetApprovalErrorCode = 'cannot-reset' | 'linked-to-journal-entry';

export interface ResetApprovalCheckValues {
  /** `self.mapped('can_reset')`, one boolean per expense. */
  readonly canReset: readonly boolean[];
  /** `self.account_move_id.mapped('state')`, in recordset order. */
  readonly moveStates: readonly (string | null)[];
}

/**
 * _check_can_reset_approval (:1715-1719): the user needs the reset right on
 * every expense and no linked move may leave the draft state (Odoo's False is
 * no move here).
 */
export function checkCanResetApproval(
  values: ResetApprovalCheckValues,
): ResetApprovalErrorCode | null {
  if (!values.canReset.every((canReset) => canReset)) return 'cannot-reset';
  if (values.moveStates.some((state) => state !== null && state !== 'draft')) {
    return 'linked-to-journal-entry';
  }
  return null;
}

/** Why _check_can_create_move refuses; the caller renders the Odoo message. */
export type CreateMoveErrorCode = 'not-approved' | 'missing-payment-mode';

export interface CreateMoveExpense {
  readonly state: string | null;
  /** `payment_mode`; null is Odoo's False. */
  readonly paymentMode: string | null;
}

/**
 * _check_can_create_move (:1721-1726): only approved expenses get a journal
 * entry, and each must say how it was paid.
 */
export function checkCanCreateMove(
  expenses: readonly CreateMoveExpense[],
): CreateMoveErrorCode | null {
  if (expenses.some((expense) => expense.state !== 'approved')) return 'not-approved';
  if (expenses.some((expense) => expense.paymentMode === null)) return 'missing-payment-mode';
  return null;
}

export interface DoApproveExpense {
  readonly id: bigint;
  readonly state: string | null;
}

export interface DoApproveValues {
  readonly expenses: readonly DoApproveExpense[];
  readonly userId: bigint;
  /** `fields.Datetime().now()`. */
  readonly now: string;
}

export interface DoApproveResult {
  /** The expenses `filtered(state in {submitted, draft})`, in order. */
  readonly expenseIds: readonly bigint[];
  /** The values written on each of them. */
  readonly values: {
    readonly approvalState: 'approved';
    readonly managerId: bigint;
    readonly approvalDate: string;
  };
}

/**
 * _do_approve (:1728-1737): only submitted or draft expenses are approved,
 * stamped with the approving user and the current time; move creation is the
 * caller's.
 */
export function doApprove(values: DoApproveValues): DoApproveResult {
  const expenseIds = values.expenses
    .filter((expense) => expense.state === 'submitted' || expense.state === 'draft')
    .map((expense) => expense.id);
  return {
    expenseIds,
    values: {
      approvalState: 'approved',
      managerId: values.userId,
      approvalDate: values.now,
    },
  };
}

/** The fields _do_reset_approval clears (Odoo's False is null). */
export interface DoResetApprovalResult {
  readonly approvalState: null;
  readonly approvalDate: null;
  readonly lastNotificationDate: null;
  readonly accountMoveId: null;
}

/** _do_reset_approval (:1818-1820): clear the approval stamp and the move link. */
export function doResetApproval(): DoResetApprovalResult {
  return {
    approvalState: null,
    approvalDate: null,
    lastNotificationDate: null,
    accountMoveId: null,
  };
}

export interface RefuseMove {
  readonly id: bigint;
  readonly state: string | null;
}

/** Why _do_refuse refuses; the caller renders the Odoo message. */
export type DoRefuseErrorCode = 'linked-to-journal-entry';

export type DoRefuseResult =
  | { readonly action: 'error'; readonly error: DoRefuseErrorCode }
  | {
      readonly action: 'refuse';
      /** Draft moves unlinked first; empty when there are none. */
      readonly draftMoveIds: readonly bigint[];
      readonly approvalState: 'refused';
    };

/**
 * _do_refuse (:1822-1839): a non-draft journal entry blocks the refusal;
 * draft moves are unlinked and the approval state becomes refused. Posting
 * the refusal message is the caller's.
 */
export function doRefuse(moves: readonly RefuseMove[]): DoRefuseResult {
  if (moves.some((move) => move.state !== 'draft')) {
    return { action: 'error', error: 'linked-to-journal-entry' };
  }
  return {
    action: 'refuse',
    draftMoveIds: moves.filter((move) => move.state === 'draft').map((move) => move.id),
    approvalState: 'refused',
  };
}
