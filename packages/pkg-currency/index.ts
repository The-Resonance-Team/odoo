/**
 * Pure, unrounded currency-rate selection and conversion.
 * The only public entry point of this package (see packages/README.md).
 *
 * Callers must first establish canonical currency and company identities,
 * check access, resolve the root company, and validate a canonical day.
 * `convertUnrounded` is not Odoo's default `_convert`, which calls
 * `to_currency.round()` when `round=True`; no rounding is done here.
 */

import { floatCompare, floatIsZero, floatRound } from './lib/float-round';
import { factor, selectRate } from './lib/select';

import type { RateRow, SelectedRate } from './lib/types';

export type { RateRow, SelectedRate };
export { selectRate };

/**
 * `res.currency.round` (res_currency.py:289-296): the amount at the
 * currency's rounding. The caller supplies the rounding; this package has no
 * currency records.
 */
export function roundCurrency(amount: number, rounding: number): number {
  return floatRound(amount, { precisionRounding: rounding });
}

/**
 * `res.currency.compare_amounts` (:298-318): both sides are rounded first,
 * so 1.432 and 1.431 are equal at 0.01 while 0.006 and 0.002 are not.
 */
export function compareCurrencyAmounts(amount1: number, amount2: number, rounding: number): number {
  return floatCompare(amount1, amount2, { precisionRounding: rounding });
}

/**
 * `res.currency.is_zero` (:321-333): small enough to be zero at the
 * rounding. It rounds the difference, so it is not always equivalent to
 * `compareCurrencyAmounts(a, b) === 0`.
 */
export function isCurrencyZero(amount: number, rounding: number): boolean {
  return floatIsZero(amount, { precisionRounding: rounding });
}

/**
 * Odoo's default `_convert` (:359-378): `convertUnrounded` then the target
 * currency's `round` (`toRounding` is that currency's rounding).
 */
export function convert(
  amount: number,
  fromCurrency: bigint,
  toCurrency: bigint,
  rows: readonly RateRow[],
  rootCompany: bigint,
  day: string,
  toRounding: number,
): number {
  return roundCurrency(
    convertUnrounded(amount, fromCurrency, toCurrency, rows, rootCompany, day),
    toRounding,
  );
}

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
