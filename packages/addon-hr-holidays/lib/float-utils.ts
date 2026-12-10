// Pure port of the Odoo float helpers used by the hr.leave computes.
// Source: odoo-old/odoo/tools/float_utils.py (pinned 67611077d3ee):
// float_round HALF-UP :57-153, float_is_zero :157-186, float_compare :216-261.

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * `float_round(value, precision_digits, rounding_method='HALF-UP')`
 * (float_utils.py:57-153). Odoo normalizes by the inverted rounding factor,
 * tips exact ties with a magnitude-scaled epsilon, rounds, then denormalizes.
 */
/**
 * `float_round(value, precision_rounding, rounding_method='HALF-UP')` with a
 * rounding unit instead of precision digits, e.g. 0.5 for half days.
 */
export function floatRoundTo(value: number, precisionRounding: number): number {
  if (precisionRounding === 0 || value === 0) {
    return 0;
  }
  const normalized = value / precisionRounding;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon) * precisionRounding;
}

export function floatRound(value: number, precisionDigits: number): number {
  return floatRoundTo(value, 10 ** -precisionDigits);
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
  const rounded1 = floatRound(value1, precisionDigits);
  const rounded2 = floatRound(value2, precisionDigits);
  const delta = rounded1 - rounded2;
  if (floatIsZero(delta, precisionDigits)) {
    return 0;
  }
  return delta < 0 ? -1 : 1;
}
