// Currency minor/major unit conversion.
// Source: Odoo 20 addons/payment/utils.py:146-191
// (`to_major_currency_units`, `to_minor_currency_units`).
//
// Odoo takes a `res.currency` record; the port takes the two fields it reads
// (name and decimal places) so it stays ORM-free.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { currencyMinorUnits } from './tables/currency-minor-units';

/** The `res.currency` fields the conversion reads. */
export interface CurrencyRef {
  readonly name: string;
  readonly decimalPlaces: number;
}

function decimalNumber(
  currency: CurrencyRef | undefined,
  arbitraryDecimalNumber: number | undefined,
): number {
  if (arbitraryDecimalNumber !== undefined) return arbitraryDecimalNumber;
  if (!currency) {
    throw new Error('A currency is required when no decimal number is given.');
  }
  return currencyMinorUnits(currency.name, currency.decimalPlaces);
}

/**
 * Convert an amount in minor units to major units.
 *
 * Odoo `to_major_currency_units` (utils.py:146-165): the amount is rounded to
 * an integer, then divided by 10^decimals. Decimals come from the ISO 4217
 * table, falling back to the currency's decimal places, or from the arbitrary
 * decimal number when given.
 */
export function toMajorCurrencyUnits(
  minorAmount: number,
  currency?: CurrencyRef,
  arbitraryDecimalNumber?: number,
): number {
  const decimals = decimalNumber(currency, arbitraryDecimalNumber);
  return floatRound(minorAmount, { precisionDigits: 0 }) / 10 ** decimals;
}

/**
 * Convert an amount in major units to minor units.
 *
 * Odoo `to_minor_currency_units` (utils.py:168-191): the amount scaled by
 * 10^decimals is rounded DOWN to an integer (Python `int` truncation).
 * Decimals are resolved like `toMajorCurrencyUnits`.
 */
export function toMinorCurrencyUnits(
  majorAmount: number,
  currency?: CurrencyRef,
  arbitraryDecimalNumber?: number,
): number {
  const decimals = decimalNumber(currency, arbitraryDecimalNumber);
  return Math.trunc(
    floatRound(majorAmount * 10 ** decimals, {
      precisionDigits: 0,
      roundingMethod: 'DOWN',
    }),
  );
}
