// Shared pure helpers for the IAP ports.
// Source: odoo-old/addons/iap/models/ (pinned 67611077d3ee) and CPython
// number semantics.

/** A leaf of an Odoo domain, e.g. `['company_ids', 'in', [1]]`. */
export type DomainLeaf = readonly [string, string, unknown];

/** An Odoo domain in prefix notation: operators and leaves, in source order. */
export type OdooDomain = ReadonlyArray<string | DomainLeaf>;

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
 * Python's one-argument round. NaN and infinity raise like Python.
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

/**
 * Python `str(float)`: the shortest decimal that round-trips, fixed while the
 * decimal point sits after at most 16 digits and no more than 4 leading
 * zeros, exponential otherwise, always with a fractional part. Used by the
 * balance and service-pack display computes (iap_account.py:60,
 * iap_service_pack.py:23).
 */
export function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Number.POSITIVE_INFINITY) return 'inf';
  if (value === Number.NEGATIVE_INFINITY) return '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';

  const sign = value < 0 ? '-' : '';
  const [mantissa, exponentPart] = Math.abs(value).toExponential().split('e');
  const exponent = Number(exponentPart);
  const digits = mantissa.replace('.', '');
  const decimalPoint = exponent + 1;

  let body: string;
  if (decimalPoint > -4 && decimalPoint <= 16) {
    if (decimalPoint <= 0) {
      body = `0.${'0'.repeat(-decimalPoint)}${digits}`;
    } else if (decimalPoint >= digits.length) {
      body = `${digits}${'0'.repeat(decimalPoint - digits.length)}.0`;
    } else {
      body = `${digits.slice(0, decimalPoint)}.${digits.slice(decimalPoint)}`;
    }
  } else {
    const head = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    const exponentSign = exponent < 0 ? '-' : '+';
    body = `${head}e${exponentSign}${String(Math.abs(exponent)).padStart(2, '0')}`;
  }
  return sign + body;
}

/**
 * Python's `f"{int(value)}"` for a truncated float: full decimal digits, never
 * JS exponential notation (`String(1e21)` is "1e+21").
 */
export function formatPythonInteger(value: number): string {
  const truncated = Math.trunc(value);
  return Number.isSafeInteger(truncated) ? String(truncated) : BigInt(truncated).toString();
}

/**
 * `secrets.compare_digest` for two tokens: same length and no differing
 * character, with the work independent of where they differ. Used by
 * iap_account.py:187.
 */
export function tokensMatch(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
