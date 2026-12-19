// CPython value semantics used by the gamification port.

/**
 * CPython `round(value, ndigits)` for a float (Python 3): the exact binary
 * double is rounded to `ndigits` decimal places, ties to even. The value is
 * decomposed into `mantissa * 2^exponent` and the rounding is done on exact
 * integers, so `round(2.675, 2)` is 2.67 like CPython, not 2.68.
 * Source: gamification_goal.py:77-89 calls `round(..., 2)`.
 */
export function pythonRound(value: number, ndigits = 0): number {
  if (Number.isNaN(value)) throw new Error('cannot convert float NaN to integer');
  if (!Number.isFinite(value)) throw new Error('cannot convert float infinity to integer');
  if (!Number.isInteger(ndigits)) throw new Error(`ndigits must be an integer: ${ndigits}`);
  if (value === 0) return value;

  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value, false);
  const bits = view.getBigUint64(0, false);
  const negative = bits >> 63n === 1n;
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  let mantissa = bits & ((1n << 52n) - 1n);
  let exponent: number;
  if (exponentBits === 0) {
    exponent = -1074;
  } else {
    mantissa |= 1n << 52n;
    exponent = exponentBits - 1075;
  }

  // |value| * 10^ndigits = mantissa * 2^exponent * 10^ndigits.
  let numerator = mantissa;
  let denominator = 1n;
  if (ndigits >= 0) {
    numerator *= 10n ** BigInt(ndigits);
  } else {
    denominator *= 10n ** BigInt(-ndigits);
  }
  if (exponent >= 0) {
    numerator <<= BigInt(exponent);
  } else {
    denominator <<= BigInt(-exponent);
  }

  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const twice = 2n * remainder;
  if (twice > denominator || (twice === denominator && quotient % 2n === 1n)) {
    quotient += 1n;
  }
  const result = Number(`${quotient}e${-ndigits}`);
  return negative ? -result : result;
}
