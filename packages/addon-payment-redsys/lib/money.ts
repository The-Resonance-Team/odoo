// Supporting helpers for payment_redsys's use of Odoo's money conversions:
// addons/payment/utils.py:146-188 and odoo/tools/float_utils.py:72-150.
// The ISO 4217 minor-unit table and the res.currency record stay with the
// caller, which supplies the effective number of decimals.

export interface CurrencyInfo {
  readonly name: string;
  /** `res.currency.iso_numeric`: an integer in Odoo 20. */
  readonly isoNumeric: number;
  /** `res.currency.decimal_places`, or payment's ISO 4217 override for the name. */
  readonly decimalPlaces: number;
}

const EPSILON_MAGNITUDE_OFFSET = 50;

/** The epsilon Odoo adds to break floating-point ties (float_utils.py:129-132). */
function epsilonFor(value: number): number {
  return 2 ** (Math.log2(Math.abs(value)) - EPSILON_MAGNITUDE_OFFSET);
}

/** Odoo `float_round(value, precision_digits=0, rounding_method="HALF-UP")`. */
function roundHalfUpToInteger(value: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const epsilon = epsilonFor(value);
  return Math.sign(value) * Math.round(Math.abs(value) + epsilon);
}

/** Odoo `float_round(value, precision_digits=0, rounding_method="DOWN")`. */
function roundDownToInteger(value: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const epsilon = epsilonFor(value);
  return Math.trunc(value + Math.sign(value) * epsilon);
}

/** `payment.utils.to_minor_currency_units` (utils.py:168-188). */
export function toMinorCurrencyUnits(amount: number, decimalPlaces: number): number {
  return Math.trunc(roundDownToInteger(amount * 10 ** decimalPlaces));
}

/** `payment.utils.to_major_currency_units` (utils.py:146-166). */
export function toMajorCurrencyUnits(minorAmount: number, decimalPlaces: number): number {
  return roundHalfUpToInteger(minorAmount) / 10 ** decimalPlaces;
}
