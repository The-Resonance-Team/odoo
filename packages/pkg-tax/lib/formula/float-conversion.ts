// Exact conversion of integers, ratios and decimal literals to the nearest double (ties to even), as
// CPython does for `float(int)`, `int / int` and float literals. No string round trip through the
// engine's number parser is used (pkg-tax bans it, see tests/no-io.test.ts): the double is assembled
// from its IEEE 754 bits.

const view = new DataView(new ArrayBuffer(8));

const MIN_UNIT_EXP = -1074; // exponent of the smallest subnormal
const MANTISSA_BITS = 53;

function bitLength(n: bigint): number {
  return n === 0n ? 0 : n.toString(2).length;
}

function fromBits(negative: boolean, biased: number, fraction: bigint): number {
  view.setBigUint64(0, (negative ? 1n << 63n : 0n) | (BigInt(biased) << 52n) | fraction);
  return view.getFloat64(0);
}

/**
 * The double nearest to `numerator / denominator` (denominator > 0), ties to even. Overflow gives
 * +-Infinity and underflow +-0, like the IEEE division the callers model.
 */
export function ratioToDouble(numerator: bigint, denominator: bigint): number {
  if (denominator <= 0n) throw new RangeError('denominator must be positive');
  const negative = numerator < 0n;
  const p = negative ? -numerator : numerator;
  if (p === 0n) return 0;
  // quotient m = floor(p / (q * 2^e)) has 55 or 56 bits; `sticky` records a non-zero remainder.
  const e = bitLength(p) - bitLength(denominator) - 55;
  let m: bigint;
  let sticky: boolean;
  if (e >= 0) {
    const d = denominator << BigInt(e);
    m = p / d;
    sticky = p % d !== 0n;
  } else {
    const n = p << BigInt(-e);
    m = n / denominator;
    sticky = n % denominator !== 0n;
  }
  // The result is q * 2^unitExp with q below 2^53 (normal numbers) or unitExp = -1074 (subnormal).
  const unitExp = Math.max(e + bitLength(m) - MANTISSA_BITS, MIN_UNIT_EXP);
  const shift = BigInt(unitExp - e);
  let q = m >> shift;
  const rest = m & ((1n << shift) - 1n);
  const half = 1n << (shift - 1n);
  if (rest > half || (rest === half && (sticky || (q & 1n) === 1n))) q += 1n;
  let exp = unitExp;
  if (q === 1n << BigInt(MANTISSA_BITS)) {
    q >>= 1n;
    exp += 1;
  }
  if (q === 0n) return negative ? -0 : 0;
  if (bitLength(q) < MANTISSA_BITS) return fromBits(negative, 0, q); // subnormal
  const biased = exp + 1075;
  return biased >= 2047
    ? negative
      ? -Infinity
      : Infinity
    : fromBits(negative, biased, q & ((1n << 52n) - 1n));
}

/** `float(n)` for an int: the nearest double, ties to even; +-Infinity when Python raises OverflowError. */
export function bigintToDouble(n: bigint): number {
  return ratioToDouble(n, 1n);
}

// Beyond these decimal magnitudes the value is surely infinite or zero, so no 10 ** exp is built.
const DECIMAL_MAGNITUDE_LIMIT = 400;

/** `digits * 10 ** exponent10` as the nearest double (digits >= 0), like `float("123e-5")`. */
export function decimalToDouble(digits: bigint, exponent10: number): number {
  if (digits === 0n) return 0;
  const magnitude = digits.toString().length + exponent10;
  if (magnitude > DECIMAL_MAGNITUDE_LIMIT) return Infinity;
  if (magnitude < -DECIMAL_MAGNITUDE_LIMIT) return 0;
  return exponent10 >= 0
    ? ratioToDouble(digits * 10n ** BigInt(exponent10), 1n)
    : ratioToDouble(digits, 10n ** BigInt(-exponent10));
}
