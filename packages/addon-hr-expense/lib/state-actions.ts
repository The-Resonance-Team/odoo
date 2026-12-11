// Pure ports of the hr.expense reset and policy-cap action plans.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   action_reset                     :1450-1462
//   action_cap_reimbursement_to_policy :1464-1499
// Move reversal/unlink, the split wizard, the approve/refuse calls and the
// analytic validation stay in the ORM layer.

import { roundCurrency } from '@odoo/pkg-currency';

import { checkCanResetApproval } from './approval';
import { getSplitValues } from './split';

import type { ResetApprovalErrorCode } from './approval';
import type { CannotApproveReason } from './rights';
import type { SplitExpenseValues, SplitValuesInput } from './split';

export interface ResetMove {
  readonly id: bigint;
  readonly state: string | null;
  /** `fields.Date.context_today(move)`, resolved by the caller. */
  readonly invoiceDate: string;
}

export interface ResetValues {
  /** `self.mapped('can_reset')`, one boolean per expense. */
  readonly canReset: readonly boolean[];
  /** `self.account_move_id`, in recordset order. */
  readonly moves: readonly ResetMove[];
}

export type ResetPlan =
  | { readonly action: 'error'; readonly error: ResetApprovalErrorCode }
  | {
      readonly action: 'reset';
      /** Draft moves unlinked before the reset. */
      readonly draftMoveIds: readonly bigint[];
      /** Non-draft moves reversed (cancel=True) with their invoice date. */
      readonly reverseMoves: readonly {
        readonly moveId: bigint;
        readonly invoiceDate: string;
      }[];
    };

/**
 * action_reset (:1450-1462): the reset guard, then the linked moves split
 * into draft ones to unlink and non-draft ones to reverse before
 * `_do_reset_approval` clears the approval fields.
 */
export function planReset(values: ResetValues): ResetPlan {
  const error = checkCanResetApproval({
    canReset: values.canReset,
    moveStates: values.moves.map((move) => move.state),
  });
  if (error !== null) return { action: 'error', error };
  return {
    action: 'reset',
    draftMoveIds: values.moves.filter((move) => move.state === 'draft').map((move) => move.id),
    reverseMoves: values.moves
      .filter((move) => move.state !== 'draft')
      .map((move) => ({ moveId: move.id, invoiceDate: move.invoiceDate })),
  };
}

/** Why action_cap_reimbursement_to_policy raises; the caller renders the Odoo message. */
export type CapReimbursementErrorCode = 'cannot-approve' | 'not-submitted-or-not-exceeding';

export interface CapReimbursementValues {
  /** `_get_cannot_approve_reason()` for the expense; null when approvable. */
  readonly cannotApproveReason: CannotApproveReason | null;
  readonly state: string | null;
  readonly isExpenseExceedingJobPositionLimit: boolean;
  /** `expense_job_position_limit_amount_currency`. */
  readonly expenseJobPositionLimitAmountCurrency: number;
  /** `total_amount_currency`. */
  readonly totalAmountCurrency: number;
  /** `currency_id.round`'s rounding. */
  readonly currencyRounding: number;
  /** The inputs of `_get_split_values()` for the expense. */
  readonly split: SplitValuesInput;
}

export type CapReimbursementPlan =
  | { readonly action: 'error'; readonly error: CapReimbursementErrorCode }
  | {
      readonly action: 'cap';
      readonly cappedAmountCurrency: number;
      readonly exceededAmountCurrency: number;
      /** The two split lines with their totals overridden. */
      readonly splitValues: readonly [SplitExpenseValues, SplitExpenseValues];
    };

/**
 * action_cap_reimbursement_to_policy (:1464-1499): only an approvable,
 * submitted expense exceeding a job position limit is capped; the first split
 * line takes the limit and the second the rounded excess. Creating the wizard,
 * approving the capped expense and refusing the excess are the caller's.
 */
export function planCapReimbursement(values: CapReimbursementValues): CapReimbursementPlan {
  if (values.cannotApproveReason !== null) {
    return { action: 'error', error: 'cannot-approve' };
  }
  if (values.state !== 'submitted' || !values.isExpenseExceedingJobPositionLimit) {
    return { action: 'error', error: 'not-submitted-or-not-exceeding' };
  }
  const cappedAmountCurrency = values.expenseJobPositionLimitAmountCurrency;
  const exceededAmountCurrency = roundCurrency(
    values.totalAmountCurrency - cappedAmountCurrency,
    values.currencyRounding,
  );
  const [cappedLine, exceededLine] = getSplitValues(values.split);
  return {
    action: 'cap',
    cappedAmountCurrency,
    exceededAmountCurrency,
    splitValues: [
      { ...cappedLine, totalAmountCurrency: cappedAmountCurrency },
      { ...exceededLine, totalAmountCurrency: exceededAmountCurrency },
    ],
  };
}
