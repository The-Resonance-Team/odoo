/**
 * Number and date formatting shared by the e-invoo port.
 *
 * These reproduce the Odoo 20 helpers the addon calls so request values match
 * the Python ones.
 */

/**
 * Format a double like Python's `%.*f`, the formatter behind Odoo's
 * `float_repr`.
 *
 * Odoo 20 `odoo/tools/float_utils.py:313-335`: a value that `float_is_zero`
 * considers zero at this precision is first replaced by `0.0` (dropping a
 * negative sign), then formatted with `%.*f`. Python's fixed-point format
 * rounds the exact binary value of the double to the nearest decimal, ties to
 * even; this port does the same with exact big-integer arithmetic instead of
 * JavaScript's `toFixed` (which rounds ties away from zero). Used at
 * `l10n_gr_edi_e_invoo/models/account_move.py:109` for the invoice total.
 */
export function odooFloatRepr(value: number, precisionDigits: number): string {
  if (Number.isNaN(value)) {
    return 'nan';
  }
  if (value === Infinity) {
    return 'inf';
  }
  if (value === -Infinity) {
    return '-inf';
  }
  if (value === 0) {
    return formatScaled(0n, precisionDigits);
  }
  const rounded = roundToDigits(Math.abs(value), precisionDigits);
  if (rounded === 0n) {
    return formatScaled(0n, precisionDigits);
  }
  return `${value < 0 ? '-' : ''}${formatScaled(rounded, precisionDigits)}`;
}

/** Exact `|value| * 10^digits` rounded to an integer, ties to even. */
function roundToDigits(absValue: number, digits: number): bigint {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, absValue);
  const bits = view.getBigUint64(0);
  const exponentBits = Number((bits >> 52n) & 0x7ffn);
  let mantissa = bits & ((1n << 52n) - 1n);
  let exponent: number;
  if (exponentBits === 0) {
    exponent = -1074;
  } else {
    mantissa |= 1n << 52n;
    exponent = exponentBits - 1075;
  }
  // value == mantissa * 2^exponent, so value * 10^digits == mantissa * 5^digits * 2^(exponent + digits)
  const scaled = mantissa * 5n ** BigInt(digits);
  const shift = exponent + digits;
  if (shift >= 0) {
    return scaled << BigInt(shift);
  }
  const divisor = 1n << BigInt(-shift);
  const quotient = scaled / divisor;
  const remainder = scaled % divisor;
  const twice = remainder * 2n;
  if (twice > divisor || (twice === divisor && quotient % 2n === 1n)) {
    return quotient + 1n;
  }
  return quotient;
}

/** Render an integer scaled by 10^digits as a fixed-point decimal. */
function formatScaled(scaled: bigint, digits: number): string {
  const text = scaled.toString().padStart(digits + 1, '0');
  if (digits === 0) {
    return text;
  }
  return `${text.slice(0, -digits)}.${text.slice(-digits)}`;
}

/**
 * Odoo `fields.Date.to_string` (`odoo/orm/fields_temporal.py:186-194`):
 * `strftime('%Y-%m-%d')`. Odoo dates carry no timezone, so the UTC
 * components of the instant are used.
 */
export function odooDateToString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * Odoo `fields.Datetime.to_string` (`odoo/orm/fields_temporal.py:271-280`):
 * `strftime('%Y-%m-%d %H:%M:%S')`, truncating milliseconds and timezone.
 */
export function odooDatetimeToString(value: Date): string {
  return value.toISOString().slice(0, 19).replace('T', ' ');
}
