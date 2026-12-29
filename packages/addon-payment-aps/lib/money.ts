// Currency-unit conversion used by payment_aps (payment/utils.py:146-190).
// The currency's decimal number (ISO minor units, else decimal_places) is
// resolved by the caller: payment's CURRENCY_MINOR_UNITS table is not ported.

import { floatRound } from '@odoo/pkg-currency/float-round';

/**
 * `payment_utils.to_minor_currency_units`: multiply by 10^k, float_round
 * DOWN to an integer, then int() truncation.
 */
export function toMinorCurrencyUnits(majorAmount: number, decimalNumber: number): number {
  return Math.trunc(
    floatRound(majorAmount * 10 ** decimalNumber, {
      precisionDigits: 0,
      roundingMethod: 'DOWN',
    }),
  );
}

/**
 * `payment_utils.to_major_currency_units`: float_round HALF-UP to an integer,
 * then divide by 10^k.
 */
export function toMajorCurrencyUnits(minorAmount: number, decimalNumber: number): number {
  return floatRound(minorAmount, { precisionDigits: 0 }) / 10 ** decimalNumber;
}
