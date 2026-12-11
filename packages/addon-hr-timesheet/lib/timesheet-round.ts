// Python and Odoo rounding used by the hr_timesheet computes.
// Source: odoo-old/addons/hr_timesheet/models/project_task.py
//   round(total / allocated, 2) :121
// Source: odoo-old/addons/hr_timesheet/models/project_project.py
//   round(sum, 2) :80; round(...) :96-113
// Source: odoo-old/odoo/tools/float_utils.py float_round :57-153
// These are local ports: this package has no dependency in this slice.

/**
 * Python's built-in `round(float)`: halves round to even (banker's
 * rounding), unlike `Math.round`, which rounds halves away from zero.
 */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) {
    return floor + 1;
  }
  if (fraction < 0.5) {
    return floor;
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

interface Decomposed {
  readonly mantissa: bigint;
  readonly exponent: number;
}

// value = mantissa * 2 ** exponent, exactly (IEEE 754 double).
function decompose(value: number): Decomposed {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value, false);
  const high = view.getUint32(0, false);
  const low = view.getUint32(4, false);
  const negative = (high & 0x80000000) !== 0;
  const exponentBits = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  const mantissa = exponentBits === 0 ? fraction : (1n << 52n) | fraction;
  const exponent = exponentBits === 0 ? -1074 : exponentBits - 1075;
  return { mantissa: negative ? -mantissa : mantissa, exponent };
}

/**
 * Exact Python `round(value, 2)`: half to even on the exact binary value,
 * then the nearest double to the rounded decimal. It is not
 * `pythonRound(value * 100) / 100`, which double-rounds.
 */
export function pythonRound2(value: number): number {
  if (Number.isNaN(value)) {
    throw new Error('cannot convert float NaN to integer');
  }
  if (!Number.isFinite(value)) {
    throw new Error('cannot convert float infinity to integer');
  }
  if (value === 0) {
    return value;
  }

  const { mantissa, exponent } = decompose(value);
  let numerator = mantissa * 100n;
  let denominator = 1n;
  if (exponent > 0) {
    numerator <<= BigInt(exponent);
  } else if (exponent < 0) {
    denominator <<= BigInt(-exponent);
  }

  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const twiceRemainder = 2n * (remainder < 0n ? -remainder : remainder);
  if (twiceRemainder > denominator || (twiceRemainder === denominator && quotient % 2n !== 0n)) {
    quotient += numerator < 0n ? -1n : 1n;
  }
  if (quotient === 0n) {
    return value < 0 ? -0 : 0;
  }
  return Number(`${quotient}e-2`);
}

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * `float_round(value, precision_digits, rounding_method='HALF-UP')`
 * (float_utils.py:57-153): Odoo normalizes by the inverted rounding factor,
 * tips exact ties with a magnitude-scaled epsilon, rounds, then denormalizes.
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
