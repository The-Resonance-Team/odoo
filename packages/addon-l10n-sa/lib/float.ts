/**
 * Odoo float helpers for the ZATCA QR totals.
 *
 * Ported from odoo/tools/float_utils.py: round (the Python 2 style half-away
 * shim, :25-37), float_round with the HALF-UP method (:93-176), float_is_zero
 * (:190-228) and float_repr (:313-329). Only HALF-UP is needed by l10n_sa.
 */

/** Python 2 round: ties go away from zero (float_utils.py:25-37). */
function odooRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return value >= 0 ? floor + 1 : floor;
}

/** float_round(value, precision_digits, rounding_method='HALF-UP'). */
export function floatRound(value: number, precisionDigits: number): number {
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) return 0;
  const scale = 1 / roundingFactor;
  const normalized = value * scale;
  // Epsilon tips binary representations that sit just below a tie (float_utils.py:142-149).
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  const rounded = odooRound(normalized + Math.sign(normalized) * epsilon);
  return rounded / scale;
}

/** float_is_zero at a number of decimal digits. */
export function floatIsZero(value: number, precisionDigits: number): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}

/** float_repr: '%.*f', with a zeroed sign when the value is zero at that precision. */
export function floatRepr(value: number, precisionDigits: number): string {
  const normalized = floatIsZero(value, precisionDigits) ? 0 : value;
  return normalized.toFixed(precisionDigits);
}
