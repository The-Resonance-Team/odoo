// Currency and partner-name helpers used by `payment_worldline`.
// Source: odoo-old/addons/payment/utils.py (pinned 67611077d3ee):
// to_major_currency_units, to_minor_currency_units and split_partner_name.
// The `payment` addon is not ported yet, so this package carries the pure
// port; it can move to @odoo/addon-payment later without changing behavior.
// The ISO 4217 minor-unit table stays with the caller, which passes the
// currency's decimal places.

import { roundCurrency } from '@odoo/pkg-currency';

/**
 * `to_major_currency_units`: divide the minor amount by `10^decimalPlaces`
 * after rounding the minor amount to an integer (HALF-UP).
 */
export function toMajorCurrencyUnits(minorAmount: number, decimalPlaces: number): number {
  return roundCurrency(minorAmount, 1) / 10 ** decimalPlaces;
}

// `float_round(..., precision_digits=0, rounding_method='DOWN')`: truncate
// towards zero with Odoo's ULP epsilon correction.
function roundDownToInteger(value: number): number {
  if (value === 0) return 0;
  const epsilon = 2 ** (Math.log2(Math.abs(value)) - 50);
  const truncated = Math.trunc(value + Math.sign(value) * epsilon);
  return truncated === 0 ? 0 : truncated;
}

/** `to_minor_currency_units`: multiply by `10^decimalPlaces` and round DOWN. */
export function toMinorCurrencyUnits(majorAmount: number, decimalPlaces: number): number {
  return roundDownToInteger(majorAmount * 10 ** decimalPlaces);
}

/**
 * `split_partner_name`: the last whitespace-separated word is the surname,
 * everything before it is the first name. A single word is the first name.
 */
export function splitPartnerName(partnerName: string): [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part !== '');
  if (parts.length === 0) return ['', ''];
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}
