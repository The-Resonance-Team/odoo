// Python-compatible numeric helpers.
// Source: odoo-old/odoo/tools/float_utils.py (float_round, float_is_zero,
// float_repr) as used by lunch.cashmove.get_wallet_balance,
// lunch.order._compute_total_price and the lunch controller subtotals.

export type RoundingMethod = 'HALF-UP' | 'HALF-EVEN';

/** The py2-style round of float_utils.round: ties away from zero. */
function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * float_round(value, precision_digits=digits): normalize to the rounding
 * factor, tip exact decimal ties with Odoo's scaled epsilon, round, and
 * denormalize.
 */
export function floatRound(
  value: number,
  precisionDigits: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  if (value === 0) return 0;
  let roundingFactor = 10 ** -precisionDigits;
  let normalize = (val: number): number => val / roundingFactor;
  let denormalize = (val: number): number => val * roundingFactor;
  // Inverting small rounding factors reduces representation errors; the two
  // functions swap roles with the factor, as in Odoo.
  if (roundingFactor < 1) {
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [denormalize, normalize];
  }

  const normalized = normalize(value);
  const epsilonMagnitude = Math.log2(Math.abs(normalized));
  const epsilon = 2 ** (epsilonMagnitude - 50);

  let result: number;
  if (roundingMethod === 'HALF-UP') {
    result = roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon);
  } else {
    const integral = Math.floor(normalized);
    const remainder = Math.abs(normalized - integral);
    const isHalf = Math.abs(0.5 - remainder) < epsilon;
    if (isHalf) {
      const parity = ((integral % 2) + 2) % 2;
      result = integral + parity;
    } else {
      result = roundHalfAwayFromZero(normalized);
    }
  }
  return denormalize(result);
}

/** float_is_zero(value, precision_digits=digits). */
export function floatIsZero(value: number, precisionDigits: number): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}

/** float_repr(value, precision_digits): fixed digits, zero normalized first. */
export function floatRepr(value: number, precisionDigits: number): string {
  return (floatIsZero(value, precisionDigits) ? 0 : value).toFixed(precisionDigits);
}

/** Plain Python sum(): left to right, no compensated summation. */
export function sumNumbers(values: readonly number[]): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}
