// Pure ports of the hr.expense constraint checks.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _check_required_fields :339-361
//   _check_o2o_payment     :364-367
// Checks return reason codes instead of raising ValidationError; the caller
// renders the Odoo message (the convention of getCannotApproveReason).

import { isCurrencyZero } from '@odoo/pkg-currency';

/** One reason _check_required_fields appends to its error list. */
export type RequiredFieldsErrorCode =
  | 'description-and-product'
  | 'description'
  | 'product'
  | 'employee'
  | 'zero-total';

export interface RequiredFieldsValues {
  /** `expense.state`. */
  readonly state: string | null;
  /** `expense.name` (Odoo's falsy char). */
  readonly name: string | null;
  readonly productId: bigint | null;
  readonly employeeId: bigint | null;
  /** `expense.total_amount` and its company currency rounding. */
  readonly totalAmount: number;
  readonly companyCurrencyRounding: number;
  /** `expense.total_amount_currency` and its currency rounding. */
  readonly totalAmountCurrency: number;
  readonly currencyRounding: number;
}

/**
 * _check_required_fields (:339-361): draft expenses are skipped; a non-draft
 * one needs a description and (unless refused) a product, an employee and a
 * non-zero total in both currencies. The codes follow the source's append
 * order.
 */
export function checkRequiredFields(values: RequiredFieldsValues): RequiredFieldsErrorCode[] {
  if (values.state === 'draft') return [];
  const errors: RequiredFieldsErrorCode[] = [];
  const hasName = Boolean(values.name);
  const hasProduct = values.productId !== null;
  if (!hasName && !hasProduct && values.state !== 'refused') {
    errors.push('description-and-product');
  } else if (!hasName) {
    errors.push('description');
  } else if (!hasProduct && values.state !== 'refused') {
    errors.push('product');
  }
  if (values.employeeId === null) errors.push('employee');
  if (
    isCurrencyZero(values.totalAmount, values.companyCurrencyRounding) ||
    isCurrencyZero(values.totalAmountCurrency, values.currencyRounding)
  ) {
    errors.push('zero-total');
  }
  return errors;
}

/** Why _check_o2o_payment refuses; the caller renders the Odoo message. */
export type O2oPaymentErrorCode = 'multiple-expenses';

export interface O2oPaymentValues {
  /** `len(expense.account_move_id.origin_payment_id.expense_ids)`. */
  readonly linkedExpenseCount: number;
}

/** _check_o2o_payment (:364-367): one payment backs at most one expense. */
export function checkO2oPayment(values: O2oPaymentValues): O2oPaymentErrorCode | null {
  return values.linkedExpenseCount > 1 ? 'multiple-expenses' : null;
}
