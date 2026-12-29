// Currency unit conversion for QFPay amounts.
// Source: addons/payment/utils.py:146-191 (Odoo 20 @ 67611077d3ee).

import { floatRound } from '@odoo/pkg-currency/float-round';

/**
 * `payment_utils.to_minor_currency_units` (payment/utils.py:168-191) without
 * the res.currency record: the caller resolves the currency's minor-unit
 * decimals (payment's CURRENCY_MINOR_UNITS table over decimal_places).
 */
export function toMinorUnits(majorAmount: number, decimalPlaces: number): number {
  return Math.trunc(
    floatRound(majorAmount * 10 ** decimalPlaces, {
      precisionDigits: 0,
      roundingMethod: 'DOWN',
    }),
  );
}

/**
 * `payment_utils.to_major_currency_units` (payment/utils.py:146-165) without
 * the res.currency record.
 */
export function toMajorUnits(minorAmount: number, decimalPlaces: number): number {
  return floatRound(minorAmount, { precisionDigits: 0 }) / 10 ** decimalPlaces;
}
