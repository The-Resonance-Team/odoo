// Port of the HALF-UP rounding helpers of odoo/tools/float_utils.py used by
// the rating addon (pinned 67611077d3ee). Only the default HALF-UP method is
// ported; the UP, DOWN, HALF-DOWN and HALF-EVEN methods are out of scope.

/** Python's round-half-to-even on a double (`builtins.round`). */
function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** The float_utils.py `round` shim: Python 2 half-away-from-zero on a float. */
function legacyRound(value: number): number {
  const rounded = roundHalfEven(value);
  if (roundHalfEven(value + 1) - rounded !== 1) {
    return value + (value < 0 ? -0.5 : 0.5);
  }
  return value < 0 ? -Math.abs(rounded) : Math.abs(rounded);
}

/**
 * `float_round` (float_utils.py:100-161) with the default HALF-UP method:
 * normalize by the precision, round the normalized value with an epsilon
 * scaled to its magnitude, then denormalize.
 */
export function floatRound(value: number, precisionDigits = 0): number {
  let roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) return 0.0;
  let normalize = (val: number) => val / roundingFactor;
  let denormalize = (val: number) => val * roundingFactor;
  if (roundingFactor < 1) {
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [denormalize, normalize];
  }
  const normalizedValue = normalize(value);
  const epsilonMagnitude = Math.log2(Math.abs(normalizedValue));
  const epsilon = 2 ** (epsilonMagnitude - 50);
  const shifted = normalizedValue + (normalizedValue < 0 ? -epsilon : epsilon);
  return denormalize(legacyRound(shifted));
}

/** `float_is_zero` (float_utils.py:174-196). */
export function floatIsZero(value: number, precisionDigits = 0): boolean {
  const epsilon = 10 ** -precisionDigits;
  return value === 0.0 || Math.abs(floatRound(value, precisionDigits)) < epsilon;
}

export type FloatCompareResult = -1 | 0 | 1;

/** `float_compare` (float_utils.py:217-249): compare after rounding both sides. */
export function floatCompare(
  value1: number,
  value2: number,
  precisionDigits = 0,
): FloatCompareResult {
  if (value1 === value2) return 0;
  const rounded1 = floatRound(value1, precisionDigits);
  const rounded2 = floatRound(value2, precisionDigits);
  const delta = rounded1 - rounded2;
  if (floatIsZero(delta, precisionDigits)) return 0;
  return delta < 0 ? -1 : 1;
}
