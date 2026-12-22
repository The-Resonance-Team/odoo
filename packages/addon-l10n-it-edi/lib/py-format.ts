// Python float text conversions used by the Italian EDI formatters.
//
// Odoo's _l10n_it_edi_get_formatters (account_move.py:2248-2322) mixes
// '%.*f' % value, str(float) and float_repr. float_repr is ported in
// @odoo/pkg-tax; this file ports the first two exactly: the value is rounded
// on its exact binary value, half to even, like CPython's format().

interface ExactDecimal {
  readonly negative: boolean;
  /** value = negative * digits * 10^exp10 */
  readonly digits: bigint;
  readonly exp10: number;
}

/** Exact decimal decomposition of a finite double (it is m * 2^e). */
function exactDecimal(value: number): ExactDecimal {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const negative = bits >> 63n === 1n;
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  let mantissa = bits & 0xfffffffffffffn;
  let exp2: number;
  if (exponentBits === 0) {
    exp2 = -1074;
  } else {
    mantissa |= 1n << 52n;
    exp2 = exponentBits - 1075;
  }
  if (exp2 >= 0) {
    return { negative, digits: mantissa << BigInt(exp2), exp10: 0 };
  }
  return { negative, digits: mantissa * 5n ** BigInt(-exp2), exp10: exp2 };
}

/** 10^n for a non-negative n. */
function pow10(n: number): bigint {
  return 10n ** BigInt(n);
}

/**
 * Python '%.<precision>f' % value: round the exact binary value to
 * `precision` decimals, ties to even, and always print that many decimals
 * (a negative value keeps its sign even when it rounds to zero).
 */
export function formatFixed(value: number, precision: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`cannot format non-finite number ${value}`);
  }
  const { negative, digits, exp10 } = exactDecimal(value);
  const shift = exp10 + precision;
  let scaled: bigint;
  if (shift >= 0) {
    scaled = digits * pow10(shift);
  } else {
    const divisor = pow10(-shift);
    scaled = digits / divisor;
    const remainder = digits % divisor;
    const twice = remainder * 2n;
    if (twice > divisor || (twice === divisor && scaled % 2n === 1n)) {
      scaled += 1n;
    }
  }
  let text = scaled.toString();
  if (precision > 0) {
    text = text.padStart(precision + 1, '0');
    text = `${text.slice(0, -precision)}.${text.slice(-precision)}`;
  }
  return negative ? `-${text}` : text;
}

/**
 * Python str(float), i.e. repr(): the shortest round-tripping digits, printed
 * in fixed notation for exponents in [-4, 16) and scientific notation
 * otherwise, with at least one decimal digit in fixed notation.
 */
export function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (!Number.isFinite(value)) return value > 0 ? 'inf' : '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';

  const negative = value < 0;
  const text = String(Math.abs(value));
  let mantissa = text;
  let exponent = 0;
  const expMatch = /e([+-]?\d+)$/i.exec(text);
  if (expMatch) {
    mantissa = text.slice(0, expMatch.index);
    exponent = Number(expMatch[1]);
  }
  const dotIndex = mantissa.indexOf('.');
  const fractionLength = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1;
  const rawDigits = mantissa.replace('.', '');
  const leadingZeros = rawDigits.length - rawDigits.replace(/^0+/, '').length;
  const significant = rawDigits.slice(leadingZeros).replace(/0+$/, '') || '0';
  // Scientific exponent of the first significant digit.
  const sciExp = exponent - fractionLength + (rawDigits.length - 1 - leadingZeros);
  const sign = negative ? '-' : '';

  if (sciExp >= -4 && sciExp < 16) {
    if (sciExp >= 0) {
      const integerPart = significant.slice(0, sciExp + 1).padEnd(sciExp + 1, '0');
      const fraction = significant.slice(sciExp + 1) || '0';
      return `${sign}${integerPart}.${fraction}`;
    }
    return `${sign}0.${'0'.repeat(-sciExp - 1)}${significant}`;
  }
  const mantissaText =
    significant.length > 1 ? `${significant[0]}.${significant.slice(1)}` : significant;
  const expText = `${sciExp >= 0 ? '+' : '-'}${Math.abs(sciExp).toString().padStart(2, '0')}`;
  return `${sign}${mantissaText}e${expText}`;
}
