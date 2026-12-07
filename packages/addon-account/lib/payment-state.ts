// Pure port of account.payment._compute_state (Wave 2 payments slice).
// Source: odoo-old/addons/account/models/account_payment.py:496-518.
// The liquidity/counterpart split (_seek_for_lines) is a separate helper: the
// caller supplies the liquidity lines' residuals.

import { isCurrencyZero } from '@odoo/pkg-currency';

import type { PaymentState } from './types';

export interface PaymentStateInput {
  /** `payment.state` before the compute; null is Odoo False. */
  readonly state: PaymentState | null;
  readonly hasMove: boolean;
  /** `move.company_currency_id.rounding`. */
  readonly companyCurrencyRounding: number;
  /** `_seek_for_lines()[0].mapped('amount_residual')`. */
  readonly liquidityResiduals: readonly number[];
  /** `reconciled_invoice_ids.mapped('payment_state')`. */
  readonly reconciledInvoicePaymentStates: readonly string[];
  /** `reconciled_bill_ids.mapped('payment_state')`. */
  readonly reconciledBillPaymentStates: readonly string[];
  /** `payment.outstanding_account_type`; null when the account is unset. */
  readonly outstandingAccountType: string | null;
}

export interface PaymentStateResult {
  readonly state: PaymentState;
  /** True when Odoo also adds the payment to the is_matched recompute. */
  readonly recomputeIsMatched: boolean;
}

/**
 * _compute_state (account_payment.py:496-518): a missing state becomes draft;
 * a paid or reconciled payment with a move becomes reconciled when its
 * liquidity residuals sum to zero at the company currency rounding and paid
 * otherwise; a paid payment whose reconciled invoices or bills are all paid,
 * and whose outstanding account is not a cash asset, becomes reconciled.
 * An empty invoice or bill set is not "all paid", like Python's recordset
 * short-circuit in `recordset and all(...)`.
 */
export function computePaymentState(input: PaymentStateInput): PaymentStateResult {
  let state: PaymentState = input.state || 'draft';
  let recomputeIsMatched = false;
  if (input.hasMove && (state === 'paid' || state === 'reconciled')) {
    const residual = input.liquidityResiduals.reduce((sum, value) => sum + value, 0);
    state = isCurrencyZero(residual, input.companyCurrencyRounding) ? 'reconciled' : 'paid';
  }
  const allInvoicesPaid =
    input.reconciledInvoicePaymentStates.length > 0 &&
    input.reconciledInvoicePaymentStates.every((paymentState) => paymentState === 'paid');
  const allBillsPaid =
    input.reconciledBillPaymentStates.length > 0 &&
    input.reconciledBillPaymentStates.every((paymentState) => paymentState === 'paid');
  if (
    state === 'paid' &&
    input.outstandingAccountType !== 'asset_cash' &&
    (allInvoicesPaid || allBillsPaid)
  ) {
    state = 'reconciled';
    recomputeIsMatched = true;
  }
  return { state, recomputeIsMatched };
}
