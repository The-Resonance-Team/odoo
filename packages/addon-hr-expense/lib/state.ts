// Pure port of the hr.expense state compute.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_state :520-559
// The related move fields, the in-payment hook of account.move and the
// currency rounding come from the caller; the recordset write stays there.

import { isCurrencyZero } from '@odoo/pkg-currency';

export interface ExpenseMoveState {
  /** `account_move_id.state` ('draft', 'posted', 'cancel', ...). */
  readonly state: string | null;
  /** `account_move_id.payment_state`. */
  readonly paymentState: string | null;
  /** `account_move_id.origin_payment_id.state`. */
  readonly originPaymentState: string | null;
}

export interface StateValues {
  /** `account_move_id`; null when the expense has no journal entry. */
  readonly move: ExpenseMoveState | null;
  readonly paymentMode: string | null;
  readonly hasExistingBill: boolean;
  readonly amountResidual: number;
  readonly companyCurrencyRounding: number;
  readonly approvalState: 'submitted' | 'approved' | 'refused' | null;
  /** `account.move._get_invoice_in_payment_state()` ('paid', or 'in_payment' with the accountant module). */
  readonly invoiceInPaymentState: string;
}

/**
 * _compute_state (:520-559), in source priority order: a cancelled move is
 * paid; a company-paid expense is paid as soon as it has a move; a draft move
 * is approved; an existing bill is paid when its payment is reconciled, else
 * in the payment state; a posted move with nothing paid stays approved for
 * the employee and posted for the company; a payment in progress (or a
 * partial one with a residual) is the in-payment state; anything else is paid.
 * Without a move the approval state (or draft) is kept.
 */
export function computeState(values: StateValues): string {
  const { move } = values;
  if (move?.state === 'cancel') return 'paid';
  if (move) {
    if (values.paymentMode === 'company_account') return 'paid';
    if (move.state === 'draft') return 'approved';
    if (values.hasExistingBill) {
      return move.originPaymentState === 'reconciled' ? 'paid' : values.invoiceInPaymentState;
    }
    if (move.paymentState === 'not_paid') {
      return values.paymentMode === 'own_account' ? 'approved' : 'posted';
    }
    if (
      move.paymentState === 'in_payment' ||
      (move.paymentState === 'partial' &&
        !isCurrencyZero(values.amountResidual, values.companyCurrencyRounding))
    ) {
      return values.invoiceInPaymentState;
    }
    return 'paid';
  }
  return values.approvalState ?? 'draft';
}
