/**
 * Python's `str()` of a float, i.e. its shortest round-trip `repr`
 * (CPython's `float_repr_style` "short"). JavaScript's `String(number)` drops
 * the `.0` of an integral float and switches to exponent notation at other
 * magnitudes, so the Odoo payload strings that interpolate a float cannot use
 * it directly.
 *
 * Used where l10n_eg_edi_pos interpolates a number into text:
 * the QR URL amount (models/pos_order.py:338-343) and error flattening
 * (:390-399).
 */
export function pythonFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';

  const negative = value < 0;
  const [mantissa, exponentText] = Math.abs(value).toExponential().split('e') as [string, string];
  const digits = mantissa.replace('.', '');
  const exponent = Number(exponentText);
  const sign = negative ? '-' : '';

  // CPython switches to exponent notation below 1e-4 and from 1e16 on.
  if (exponent < -4 || exponent >= 16) {
    const head = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    const exp = `${exponent < 0 ? '-' : '+'}${String(Math.abs(exponent)).padStart(2, '0')}`;
    return `${sign}${head}e${exp}`;
  }

  if (exponent < 0) {
    return `${sign}0.${'0'.repeat(-exponent - 1)}${digits}`;
  }

  const integerDigits = exponent + 1;
  if (digits.length <= integerDigits) {
    return `${sign}${digits}${'0'.repeat(integerDigits - digits.length)}.0`;
  }
  return `${sign}${digits.slice(0, integerDigits)}.${digits.slice(integerDigits)}`;
}

/**
 * Python's `str()` for the values that reach error flattening
 * (models/pos_order.py:390-399): `None`, booleans and numbers have no
 * JavaScript equivalent spelling.
 *
 * A JSON integer and a JSON float are both `number` in JavaScript, so an
 * integral value is spelled as an integer; the original int/float distinction
 * is lost by `JSON.parse`.
 */
export function pythonStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : pythonFloatRepr(value);
  }
  return String(value);
}
