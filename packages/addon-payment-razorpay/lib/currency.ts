// Minor/major currency-unit conversions from addons/payment/utils.py:
// 146-192 (Odoo 20 @ 67611077d3ee). CURRENCY_MINOR_UNITS lookup and the
// res.currency record stay with the caller: these functions take the number
// of decimals resolved for the currency.
import { floatRound } from '@odoo/pkg-currency/float-round';

/**
 * `to_minor_currency_units`: amount * 10^decimals, rounded DOWN to an integer.
 * The DOWN rounding is Odoo's float_round(..., rounding_method="DOWN"), whose
 * epsilon correction keeps 1111.11 * 100 at 111111 instead of 111110.
 */
export function toMinorCurrencyUnits(amount: number, decimalPlaces: number): number {
  return Math.trunc(
    floatRound(amount * 10 ** decimalPlaces, { precisionDigits: 0, roundingMethod: 'DOWN' }),
  );
}

/**
 * `to_major_currency_units`: the minor amount rounded HALF-UP to an integer,
 * then divided by 10^decimals.
 */
export function toMajorCurrencyUnits(amount: number, decimalPlaces: number): number {
  return floatRound(amount, { precisionDigits: 0 }) / 10 ** decimalPlaces;
}
