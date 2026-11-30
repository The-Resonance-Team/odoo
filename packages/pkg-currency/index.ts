/**
 * Pure, unrounded currency-rate selection and conversion.
 * The only public entry point of this package (see packages/README.md).
 *
 * Callers must first establish canonical currency and company identities,
 * check access, resolve the root company, and validate a canonical day.
 * `convertUnrounded` is not Odoo's default `_convert`, which calls
 * `to_currency.round()` when `round=True`; no rounding is done here.
 */

import { factor, selectRate } from './lib/select';

import type { RateRow, SelectedRate } from './lib/types';

export type { RateRow, SelectedRate };
export { selectRate };

// ponytail: no per-call rate cache; add one if one request reads the same currency and day many times.
export function convertUnrounded(
  amount: number,
  fromCurrency: bigint,
  toCurrency: bigint,
  rows: readonly RateRow[],
  rootCompany: bigint,
  day: string,
): number {
  if (amount === 0) return 0;
  if (fromCurrency === toCurrency) return amount;
  const from = selectRate(rows, fromCurrency, rootCompany, day);
  const to = selectRate(rows, toCurrency, rootCompany, day);
  return amount * factor(from, to);
}
