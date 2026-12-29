// Port of the Odoo 20 float rounding the Xendit addon uses for amounts.
// Sources: odoo-old/odoo/tools/float_utils.py:float_round and
// odoo-old/addons/payment_xendit/models/payment_transaction.py:_get_rounded_amount (341-347).

import { CURRENCY_DECIMALS } from './const';

/**
 * `float_round(value, precision_digits, rounding_method='DOWN')`: round towards zero at the given
 * number of decimal digits, with Odoo's epsilon correction against IEEE-754 representation error.
 */
export function floatRoundDown(value: number, precisionDigits: number): number {
  if (!Number.isInteger(precisionDigits) || precisionDigits < 0) {
    throw new Error(`precision_digits must be a non-negative integer, got ${precisionDigits}`);
  }
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) {
    return 0.0;
  }

  // Odoo normalizes the value to an integer-ish scale, rounds, then denormalizes. Inverting a
  // small rounding factor reduces rounding errors, so it swaps normalization and
  // denormalization around the inverted factor.
  let scale = roundingFactor;
  let invert = false;
  if (roundingFactor < 1) {
    scale = 1 / roundingFactor;
    invert = true;
  }
  const normalize = (amount: number): number => (invert ? amount * scale : amount / scale);
  const denormalize = (amount: number): number => (invert ? amount / scale : amount * scale);

  const normalizedValue = normalize(value);
  // A tiny epsilon, scaled to the magnitude of the value, tips values that sit just below a
  // decimal boundary (e.g. 2.675 == 2.6749999999999998) the right way.
  const epsilonMagnitude = Math.log2(Math.abs(normalizedValue));
  const epsilon = 2 ** (epsilonMagnitude - 50);
  const signedEpsilon = normalizedValue < 0 ? -epsilon : epsilon;
  const result = Math.trunc(normalizedValue + signedEpsilon);
  return denormalize(result);
}

export interface RoundedAmountInput {
  readonly amount: number;
  readonly currencyName: string;
  /** `currency.decimal_places`, used when the currency is not in CURRENCY_DECIMALS. */
  readonly currencyDecimalPlaces: number;
}

/**
 * _get_rounded_amount (payment_transaction.py:341-347): round the amount down to the currency's
 * supported precision, preferring the addon's CURRENCY_DECIMALS over the currency's own digits.
 */
export function getRoundedAmount(input: RoundedAmountInput): number {
  const decimalPlaces = CURRENCY_DECIMALS[input.currencyName] ?? input.currencyDecimalPlaces;
  return floatRoundDown(input.amount, decimalPlaces);
}
