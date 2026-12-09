// Exact Python round(value, 2): half to even on the exact binary value, then
// the nearest double to the rounded decimal. crm.lead monetary computes call
// Python's built-in round (crm_lead.py:521), not Odoo's epsilon-corrected
// float_round, so 2.675 rounds to 2.67 here where float_round would give 2.68.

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

export function pythonRound2(value: number): number {
  if (Number.isNaN(value)) throw new Error('cannot convert float NaN to integer');
  if (!Number.isFinite(value)) throw new Error('cannot convert float infinity to integer');
  if (value === 0) return value;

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
  if (quotient === 0n) return value < 0 ? -0 : 0;
  return Number(`${quotient}e-2`);
}
