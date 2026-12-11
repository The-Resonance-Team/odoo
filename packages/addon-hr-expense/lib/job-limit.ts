// Pure ports of the hr.expense job-position limit computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _get_expense_job_position_limit                     :655-661
//   _compute_has_expense_job_position_limit             :663-679
//   _compute_expense_job_position_limit_amount          :682-694
//   _compute_expense_job_position_limit_amount_currency :696-707
//   _compute_is_expense_exceeding_job_position_limit    :709-718
// The product's limit lines and the employee's job are inputs, in
// hr.expense.product.job.position.limit _order (sequence, id).

import { compareCurrencyAmounts, roundCurrency } from '@odoo/pkg-currency';

export interface JobPositionLimitLine {
  readonly id: bigint;
  /** `job_ids`; empty is the generic limit. */
  readonly jobIds: readonly bigint[];
  readonly limitAmount: number;
}

export interface JobPositionLimitValues {
  readonly employeeJobId: bigint | null;
  /** `product_id.expense_job_position_limit_ids`, ordered by sequence then id. */
  readonly limitLines: readonly JobPositionLimitLine[];
}

/**
 * _get_expense_job_position_limit (:655-661): the first limit matching the
 * employee's job, else the first generic (no job) limit, else none.
 */
export function getExpenseJobPositionLimit(
  values: JobPositionLimitValues,
): JobPositionLimitLine | null {
  const jobLimit = values.limitLines.find(
    (line) => values.employeeJobId !== null && line.jobIds.includes(values.employeeJobId),
  );
  const defaultLimit = values.limitLines.find((line) => line.jobIds.length === 0);
  return jobLimit ?? defaultLimit ?? null;
}

export interface HasJobPositionLimitValues {
  readonly paymentMode: string | null;
  readonly limit: JobPositionLimitLine | null;
}

/** _compute_has_expense_job_position_limit (:663-679): only an employee-paid expense with a limit. */
export function computeHasExpenseJobPositionLimit(values: HasJobPositionLimitValues): boolean {
  return values.paymentMode === 'own_account' && values.limit !== null;
}

export interface JobPositionLimitAmountValues {
  readonly hasLimit: boolean;
  /** `_get_expense_job_position_limit().limit_amount`. */
  readonly limitAmount: number | null;
}

/**
 * _compute_expense_job_position_limit_amount (:682-694): 0 without a limit,
 * else the limit amount (0 when the recordset is empty, like Odoo reading a
 * field on an empty recordset).
 */
export function computeExpenseJobPositionLimitAmount(values: JobPositionLimitAmountValues): number {
  if (!values.hasLimit) return 0;
  return values.limitAmount ?? 0;
}

export interface JobPositionLimitAmountCurrencyValues {
  readonly limitAmount: number;
  readonly currencyRate: number;
  /** The rounding of `currency_id or company_currency_id`. */
  readonly currencyRounding: number;
}

/**
 * _compute_expense_job_position_limit_amount_currency (:696-707): the limit
 * converted at the expense rate, in the expense (or company) currency; 0
 * without a rate.
 */
export function computeExpenseJobPositionLimitAmountCurrency(
  values: JobPositionLimitAmountCurrencyValues,
): number {
  if (!values.currencyRate) return 0;
  return roundCurrency(values.limitAmount / values.currencyRate, values.currencyRounding);
}

export interface ExceedingJobPositionLimitValues {
  readonly hasLimit: boolean;
  readonly totalAmount: number;
  readonly limitAmount: number;
  readonly companyCurrencyRounding: number;
}

/** _compute_is_expense_exceeding_job_position_limit (:709-718): total above the limit, compared at the currency rounding. */
export function computeIsExpenseExceedingJobPositionLimit(
  values: ExceedingJobPositionLimitValues,
): boolean {
  return (
    values.hasLimit &&
    compareCurrencyAmounts(values.totalAmount, values.limitAmount, values.companyCurrencyRounding) >
      0
  );
}
