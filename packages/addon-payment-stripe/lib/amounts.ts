// Currency unit conversions with Stripe's decimal overrides.
// Source: Odoo 20 addons/payment_stripe/const.py:137-145 and
// addons/payment/utils.py:146-191 (used by payment_stripe through
// `arbitrary_decimal_number=const.CURRENCY_DECIMALS.get(currency.name)`).

import { floatRound } from '@odoo/pkg-currency/float-round';

import { CURRENCY_DECIMALS } from './const';

/** The `res.currency` fields the conversion reads. */
export interface CurrencyRef {
  readonly name: string;
  readonly decimalPlaces: number;
}

/**
 * The number of decimals to use for a currency.
 *
 * Odoo resolves it as `CURRENCY_DECIMALS.get(currency.name)` first and otherwise uses the
 * currency's decimal places (payment_stripe const.py:137-145 with payment utils.py:168-191).
 */
export function stripeDecimalNumber(currency: CurrencyRef): number {
  return CURRENCY_DECIMALS[currency.name] ?? currency.decimalPlaces;
}

/**
 * Convert an amount in major units to minor units.
 *
 * Odoo `to_minor_currency_units` (payment utils.py:168-191) scales by 10^decimals and rounds
 * DOWN to an integer. `Math.trunc` matches Python's `int()` on the already integral result.
 */
export function toMinorCurrencyUnits(majorAmount: number, currency: CurrencyRef): number {
  const rounded = floatRound(majorAmount * 10 ** stripeDecimalNumber(currency), {
    precisionDigits: 0,
    roundingMethod: 'DOWN',
  });
  const truncated = Math.trunc(rounded);
  return truncated === 0 ? 0 : truncated; // Python int() never returns -0.
}

/**
 * Convert an amount in minor units to major units.
 *
 * Odoo `to_major_currency_units` (payment utils.py:146-165) rounds the minor amount to an
 * integer with the default HALF-UP method, then divides by 10^decimals.
 */
export function toMajorCurrencyUnits(minorAmount: number, currency: CurrencyRef): number {
  return floatRound(minorAmount, { precisionDigits: 0 }) / 10 ** stripeDecimalNumber(currency);
}
