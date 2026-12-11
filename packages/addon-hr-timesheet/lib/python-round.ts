// Exact Python round() for the timesheet computes.
// Source: Python's round() on a float rounds to the nearest decimal with
// ndigits, ties to even, over the exact binary value of the double; Odoo calls
// it in project_project.py:80,97,100,101,107,109,114. Odoo's float_round
// (HALF-UP with an epsilon) is a different function: use addon-uom's
// floatRound for that.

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
 * Python `round(value, digits)`: half to even on the exact binary value, then
 * the nearest double to the rounded decimal. `digits` defaults to 0 like
 * Python's one-argument round. NaN and infinity raise like Python's int
 * conversion would.
 */
export function pythonRound(value: number, digits = 0): number {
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
  let numerator = mantissa * 10n ** BigInt(digits);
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
  return Number(`${quotient}e-${digits}`);
}
