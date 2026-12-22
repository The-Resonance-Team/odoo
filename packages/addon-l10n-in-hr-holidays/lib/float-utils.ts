// Pure port of the Odoo float helpers l10n_in_hr_holidays compares with.
// Source: odoo-old/odoo/tools/float_utils.py (pinned 67611077d3ee):
// float_round HALF-UP :57-153, float_is_zero :157-186, float_compare :216-261.

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** `float_round(value, precision_digits, rounding_method='HALF-UP')` (float_utils.py:57-153). */
export function floatRound(value: number, precisionDigits: number): number {
  const precisionRounding = 10 ** -precisionDigits;
  if (precisionRounding === 0 || value === 0) {
    return 0;
  }
  const normalized = value / precisionRounding;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon) * precisionRounding;
}

/** `float_is_zero(value, precision_digits)` (float_utils.py:157-186). */
export function floatIsZero(value: number, precisionDigits: number): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}

/**
 * `float_compare(value1, value2, precision_digits)` (float_utils.py:216-261):
 * both values are rounded first, then compared.
 */
export function floatCompare(value1: number, value2: number, precisionDigits: number): -1 | 0 | 1 {
  if (value1 === value2) {
    return 0;
  }
  const delta = floatRound(value1, precisionDigits) - floatRound(value2, precisionDigits);
  if (floatIsZero(delta, precisionDigits)) {
    return 0;
  }
  return delta < 0 ? -1 : 1;
}
