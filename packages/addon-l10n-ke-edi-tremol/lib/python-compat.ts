// The small pieces of Python float behaviour the Odoo serialisers rely on.
//
// Odoo builds the device payload with `str(float)`, `round(float, n)` and
// `'%.5f' % float` (l10n_ke_edi_tremol/models/account_move.py:219-220, 230,
// 233, 237). JavaScript's Number formatting and rounding differ at integral
// values and at exact halves, so those three operations are reproduced here.

/**
 * Python `str()` of a float: shortest round-tripping digits, a trailing
 * `.0` for integral values, and Python's scientific-notation thresholds
 * (plain for 1e-4 <= |value| < 1e16). Used for quantities, tax percentages and
 * discounts (account_move.py:230, 233, 237).
 */
export function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';
  if (Number.isInteger(value) && Math.abs(value) < 1e16) return `${value}.0`;

  const sign = value < 0 ? '-' : '';
  let text = String(Math.abs(value));
  let exponent = 0;
  const eIndex = text.indexOf('e');
  if (eIndex >= 0) {
    exponent = Number(text.slice(eIndex + 1));
    text = text.slice(0, eIndex);
  }
  const dot = text.indexOf('.');
  if (dot >= 0) {
    exponent -= text.length - dot - 1;
    text = text.slice(0, dot) + text.slice(dot + 1);
  }
  let start = 0;
  while (start < text.length - 1 && text[start] === '0') start += 1;
  text = text.slice(start);
  let end = text.length;
  while (end > 1 && text[end - 1] === '0') end -= 1;
  const digits = text.slice(0, end);
  // value = 0.<digits> * 10^decimalExponent
  const decimalExponent = exponent + (text.length - end) + digits.length;
  const scientificExponent = decimalExponent - 1;

  if (scientificExponent < -4 || scientificExponent >= 16) {
    const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    const expSign = scientificExponent < 0 ? '-' : '+';
    const expDigits = String(Math.abs(scientificExponent)).padStart(2, '0');
    return `${sign}${mantissa}e${expSign}${expDigits}`;
  }
  if (decimalExponent <= 0) {
    return `${sign}0.${'0'.repeat(-decimalExponent)}${digits}`;
  }
  if (decimalExponent >= digits.length) {
    return `${sign}${digits}${'0'.repeat(decimalExponent - digits.length)}.0`;
  }
  return `${sign}${digits.slice(0, decimalExponent)}.${digits.slice(decimalExponent)}`;
}

/**
 * Python 3 `round(value, ndigits)` for the money rounding at
 * account_move.py:219: the exact binary value is rounded half to even in
 * decimal and converted back to the nearest double, which is what CPython's
 * correctly-rounded implementation does.
 */
export function pythonRound(value: number, ndigits: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const negative = value < 0;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(value));
  const bits = view.getBigUint64(0);
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & ((1n << 52n) - 1n);
  const mantissa = exponentBits === 0 ? fraction : (1n << 52n) | fraction;
  const exponent = exponentBits === 0 ? -1074 : exponentBits - 1075;

  let numerator = mantissa * (exponent >= 0 ? 1n << BigInt(exponent) : 1n);
  let denominator = exponent < 0 ? 1n << BigInt(-exponent) : 1n;
  let scale = 1n;
  if (ndigits >= 0) {
    numerator *= 10n ** BigInt(ndigits);
  } else {
    denominator *= 10n ** BigInt(-ndigits);
    scale = 10n ** BigInt(-ndigits);
  }
  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const twiceRemainder = 2n * remainder;
  if (twiceRemainder > denominator || (twiceRemainder === denominator && quotient % 2n === 1n)) {
    quotient += 1n;
  }
  const magnitude = ndigits >= 0 ? Number(quotient) / 10 ** ndigits : Number(quotient * scale);
  const result = negative ? -magnitude : magnitude;
  return result === 0 ? 0 : result;
}

/**
 * Python `'%.5f' % value` (account_move.py:220). Like the C printf Python
 * delegates to, toFixed rounds the exact binary value; only exact decimal
 * ties (which toFixed rounds away from zero) can differ.
 */
export function formatPythonFixed(value: number, digits: number): string {
  return value.toFixed(digits);
}

/** `text.rstrip('0').rstrip('.')` (account_move.py:220). */
export function trimFixedZeros(text: string): string {
  return text.replace(/0+$/, '').replace(/\.$/, '');
}
