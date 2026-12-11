// Pure port of the hr.expense split values.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _get_split_values :1841-1860
// The record fields are plain values; the split wizard and its writes stay in
// the ORM layer.

import { floatRound } from '@odoo/pkg-currency/float-round';

import type { ApprovalState } from './approval';

/** One `hr.expense.split` line built by _get_split_values. */
export interface SplitExpenseValues {
  readonly name: string | null;
  readonly productId: bigint | null;
  readonly totalAmountCurrency: number;
  readonly taxIds: readonly number[];
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly employeeId: bigint | null;
  readonly approvalState: ApprovalState | null;
  readonly approvalDate: string | null;
  readonly managerId: bigint | null;
  readonly expenseId: bigint;
}

export interface SplitValuesInput {
  readonly name: string | null;
  readonly productId: bigint | null;
  readonly totalAmountCurrency: number;
  /** `currency_id.decimal_places`. */
  readonly currencyDecimalPlaces: number;
  readonly taxIds: readonly number[];
  readonly currencyId: bigint | null;
  readonly companyId: bigint | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly employeeId: bigint | null;
  readonly approvalState: ApprovalState | null;
  readonly approvalDate: string | null;
  readonly managerId: bigint | null;
  readonly expenseId: bigint;
}

/**
 * _get_split_values (:1841-1860): the expense halved, the first line rounded
 * up and the second down at the currency decimals (float_round UP/DOWN), each
 * carrying the origin fields.
 */
export function getSplitValues(values: SplitValuesInput): [SplitExpenseValues, SplitExpenseValues] {
  const halfPrice = values.totalAmountCurrency / 2;
  const priceRoundUp = floatRound(halfPrice, {
    precisionDigits: values.currencyDecimalPlaces,
    roundingMethod: 'UP',
  });
  const priceRoundDown = floatRound(halfPrice, {
    precisionDigits: values.currencyDecimalPlaces,
    roundingMethod: 'DOWN',
  });
  const line = (totalAmountCurrency: number): SplitExpenseValues => ({
    name: values.name,
    productId: values.productId,
    totalAmountCurrency,
    taxIds: values.taxIds,
    currencyId: values.currencyId,
    companyId: values.companyId,
    analyticDistribution: values.analyticDistribution,
    employeeId: values.employeeId,
    approvalState: values.approvalState,
    approvalDate: values.approvalDate,
    managerId: values.managerId,
    expenseId: values.expenseId,
  });
  return [line(priceRoundUp), line(priceRoundDown)];
}
