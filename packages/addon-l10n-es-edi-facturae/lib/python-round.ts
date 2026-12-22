// Exact Python float rounding and fixed-point formatting.
//
// Python's round(float, ndigits) and its f-string float formatting are
// correctly rounded on the exact binary value of the double, ties to even.
// JavaScript's Math.round/toFixed round ties away from zero, which differs at
// exact ties such as 0.03125 at four decimals. The Odoo Facturae code relies on
// the Python behavior for the tax rate and discount rate strings
// (account_move.py:321, 379, 445 in l10n_es_edi_facturae).

interface ExactValue {
  readonly negative: boolean;
  readonly numerator: bigint;
  readonly denominator: bigint;
}

/** The exact rational value of a finite double. */
function exactValue(value: number): ExactValue {
  if (!Number.isFinite(value)) {
    throw new RangeError(
      Number.isNaN(value)
        ? 'cannot convert float NaN to integer'
        : 'cannot convert float infinity to integer',
    );
  }
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const negative = bits >> 63n === 1n;
  const exponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & ((1n << 52n) - 1n);
  if (exponent === 0) {
    return { negative, numerator: fraction, denominator: 1n << 1074n };
  }
  const mantissa = (1n << 52n) | fraction;
  const shift = exponent - 1075;
  if (shift >= 0) {
    return { negative, numerator: mantissa << BigInt(shift), denominator: 1n };
  }
  return { negative, numerator: mantissa, denominator: 1n << BigInt(-shift) };
}

interface RoundedMagnitude {
  readonly magnitude: bigint;
  readonly negative: boolean;
}

/** |value| * 10**digits rounded half-to-even, with the sign of value. */
function roundedMagnitude(value: number, digits: number): RoundedMagnitude {
  const { negative, numerator, denominator } = exactValue(value);
  const scale = 10n ** BigInt(Math.abs(digits));
  const scaledNumerator = digits >= 0 ? numerator * scale : numerator;
  const scaledDenominator = digits >= 0 ? denominator : denominator * scale;
  const quotient = scaledNumerator / scaledDenominator;
  const remainder = scaledNumerator % scaledDenominator;
  const twice = remainder * 2n;
  let magnitude = quotient;
  if (twice > scaledDenominator) {
    magnitude += 1n;
  } else if (twice === scaledDenominator && quotient % 2n !== 0n) {
    magnitude += 1n;
  }
  return { magnitude, negative };
}

/**
 * Python's round(float, ndigits): half-to-even on the exact binary value.
 * Omitted digits return the integer as a number (Python returns int, so
 * values beyond 2**53 lose precision here). Negative digits round to tens,
 * hundreds, ... exactly like Python.
 */
export function pythonRound(value: number, digits = 0): number {
  const { magnitude, negative } = roundedMagnitude(value, digits);
  const unscaled =
    digits >= 0 ? Number(magnitude) / 10 ** digits : Number(magnitude) * 10 ** -digits;
  return negative ? -unscaled : unscaled;
}

/**
 * Python's f-string fixed formatting, `f'{value:.{digits}f}'`: half-to-even on
 * the exact binary value, always `digits` decimals (at least one for 0).
 * A negative value that rounds to zero keeps its sign, like Python's '-0.00'.
 */
export function pythonFixed(value: number, digits: number): string {
  if (!Number.isInteger(digits) || digits < 0) {
    throw new RangeError(`pythonFixed digits must be a non-negative integer, got ${digits}`);
  }
  const { magnitude, negative } = roundedMagnitude(value, digits);
  const text = magnitude.toString().padStart(digits + 1, '0');
  const whole = digits === 0 ? text : text.slice(0, -digits);
  const fraction = digits === 0 ? '' : `.${text.slice(-digits)}`;
  return `${negative ? '-' : ''}${whole}${fraction}`;
}
