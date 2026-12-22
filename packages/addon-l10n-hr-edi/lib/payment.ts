// Pure port of the Croatian unreported-payment decision of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_move.py
//   _compute_l10n_hr_payment_unreported :84-87
//   _search_l10n_hr_payment_unreported  :88-102
//
// The compute compares floats directly; the search override uses a SQL join
// and ROUND(..., 8). Only the predicates are ported: the domain and the query
// builder stay in the database layer.

export interface HrPaymentAmounts {
  /** l10n_hr_edi.addendum.payment_reported_amount. */
  readonly paymentReportedAmount: number;
  readonly amountTotal: number;
  readonly amountResidual: number;
}

/**
 * _compute_l10n_hr_payment_unreported (account_move.py:84-87): the flag is
 * true when the amount already reported differs from the paid amount
 * (total minus residual), using the exact float comparison of the compute.
 */
export function computeHrPaymentUnreported(amounts: HrPaymentAmounts): boolean {
  return amounts.paymentReportedAmount !== amounts.amountTotal - amounts.amountResidual;
}

/**
 * PostgreSQL ROUND(value, digits) for a double: half away from zero, the
 * numeric rounding the search override relies on.
 */
export function roundHalfAwayFromZero(value: number, digits: number): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled));
  return rounded / factor;
}

/**
 * _search_l10n_hr_payment_unreported (account_move.py:88-102): the SQL
 * predicate ROUND(reported - total + residual, 8) != 0, evaluated on one
 * move's values. The JOIN and the returned [('id', 'in', query)] domain are
 * not ported.
 */
export function hrPaymentUnreportedSearchMatches(amounts: HrPaymentAmounts): boolean {
  const value = amounts.paymentReportedAmount - amounts.amountTotal + amounts.amountResidual;
  return roundHalfAwayFromZero(value, 8) !== 0;
}

/**
 * _search_l10n_hr_payment_unreported (account_move.py:90-91): the override
 * only answers the 'in' operator and returns NotImplemented otherwise. */
export function isHrPaymentUnreportedSearchOperatorSupported(operator: string): boolean {
  return operator === 'in';
}
