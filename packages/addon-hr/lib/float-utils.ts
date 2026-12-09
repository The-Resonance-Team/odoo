// Pure port of the Odoo float helpers used by the hr.employee constraints.
// Source: odoo-old/odoo/tools/float_utils.py:57-153 (float_round HALF-UP)
// and :157-186 (float_is_zero).

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * float_round(value, precision_digits, rounding_method='HALF-UP')
 * (float_utils.py:57-153). Odoo normalizes by the inverted rounding factor
 * (the factor is below 1 here), tips exact ties with a magnitude-scaled
 * epsilon, rounds, and denormalizes. The port keeps that algorithm; Python's
 * round is half-even, but the epsilon makes exact ties unreachable in
 * practice, so half-away-from-zero is the same decision.
 */
export function floatRound(value: number, precisionDigits: number): number {
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) return 0;
  const inverted = 1 / roundingFactor;
  const normalized = value * inverted;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  const rounded = roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon);
  return rounded / inverted;
}

/** float_is_zero(value, precision_digits) (float_utils.py:157-186). */
export function floatIsZero(value: number, precisionDigits: number): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}
