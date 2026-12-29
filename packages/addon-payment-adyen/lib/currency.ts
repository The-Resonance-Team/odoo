// Pure port of the currency helpers payment_adyen uses.
// Sources:
//   odoo-old/addons/payment_adyen/const.py:19 (CURRENCY_DECIMALS)
//   odoo-old/addons/payment_adyen/models/payment_provider.py:115-133
//   odoo-old/addons/payment/utils.py (to_minor_currency_units / to_major_currency_units)
// The generic ISO 4217 minor-unit table belongs to the `payment` addon; the
// caller supplies the currency's already-resolved decimal places.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { CURRENCY_DECIMALS } from './constants';

/** The `res.currency` values the Adyen conversions need. */
export interface AdyenCurrency {
  readonly name: string;
  readonly decimalPlaces: number;
}

/** Adyen's decimal override for a currency code, if it has one. */
export function adyenDecimalOverride(currencyCode: string): number | undefined {
  return CURRENCY_DECIMALS[currencyCode];
}

/** The decimals Adyen expects: its override, else the currency's own. */
export function getAdyenCurrencyDecimals(currency: AdyenCurrency): number {
  return adyenDecimalOverride(currency.name) ?? currency.decimalPlaces;
}

/** `to_minor_currency_units`: major -> minor, rounded DOWN to an integer. */
export function toMinorCurrencyUnits(majorAmount: number, decimalNumber: number): number {
  const rounded = floatRound(majorAmount * 10 ** decimalNumber, {
    precisionDigits: 0,
    roundingMethod: 'DOWN',
  });
  return Math.trunc(rounded);
}

/** `to_major_currency_units`: minor -> major, the integer part kept first. */
export function toMajorCurrencyUnits(minorAmount: number, decimalNumber: number): number {
  return floatRound(minorAmount, { precisionDigits: 0 }) / 10 ** decimalNumber;
}

/** The Adyen-formatted amount: `{value, currency}`.
 *
 * Odoo returns the falsy operand itself (None or False for an empty currency
 * recordset); the port uses null for both. JSON serialization is the caller's.
 */
export interface AdyenFormattedAmount {
  readonly value: number | null;
  readonly currency: string | null;
}

/** `_adyen_get_formatted_amount` (payment_provider.py:115-133). */
export function getAdyenFormattedAmount(
  amount?: number | null,
  currency?: AdyenCurrency | null,
): AdyenFormattedAmount {
  if (!currency) return { value: null, currency: null };
  if (!amount) return { value: amount ?? null, currency: currency.name };
  return {
    value: toMinorCurrencyUnits(amount, getAdyenCurrencyDecimals(currency)),
    currency: currency.name,
  };
}
