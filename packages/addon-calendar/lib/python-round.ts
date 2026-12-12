// Python's round() on floats, used by the calendar.event computes.
// Source: Python's round(); odoo-old/addons/calendar/models/calendar_event.py
//   _get_duration :2140-2145  (round(duration, 2))
//   _compute_stop :543-559    (round((duration or 1.0) * 60))
// Math.round is not a substitute: Python rounds halves to even on the exact
// binary value, so round(0.125, 2) is 0.12 while round(0.375, 2) is 0.38.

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
 * Python's `round(value, digits)`: half to even on the exact binary value,
 * then the nearest double to the rounded decimal.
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
  return digits === 0 ? Number(quotient) : Number(`${quotient}e-${digits}`);
}
