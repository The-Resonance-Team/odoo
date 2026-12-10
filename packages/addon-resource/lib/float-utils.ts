// Pure port of the Odoo float helpers used by the resource calendar computes.
// Source: odoo-old/odoo/tools/float_utils.py (pinned 67611077d3ee):
// float_round HALF-UP :57-153, float_is_zero :157-186, float_compare :216-261.

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * `float_round(value, precision_digits, rounding_method='HALF-UP')`
 * (float_utils.py:57-153). Odoo normalizes by the inverted rounding factor
 * (the factor is below 1 for precision digits), tips exact ties with a
 * magnitude-scaled epsilon, rounds, then denormalizes. The port keeps that
 * algorithm; the epsilon makes exact ties unreachable in practice, so
 * half-away-from-zero matches Python's rounding decision.
 */
export function floatRound(value: number, precisionDigits: number): number {
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) {
    return 0;
  }
  const inverted = 1 / roundingFactor;
  const normalized = value * inverted;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  const rounded = roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon);
  return rounded / inverted;
}

/** `float_is_zero(value, precision_digits)` (float_utils.py:157-186). */
export function floatIsZero(value: number, precisionDigits: number): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}

/**
 * `float_compare(value1, value2, precision_digits)` (float_utils.py:216-261):
 * both values are rounded first, then compared. Not the same as rounding the
 * difference.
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
