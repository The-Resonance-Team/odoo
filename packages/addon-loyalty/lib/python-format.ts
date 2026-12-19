// Python's printf-style `%g` and `%i` conversions, as used by the loyalty
// description and count-display computes. Source: Python's format
// specification; odoo-old uses them at loyalty_reward.py:265-328 and
// loyalty_program.py:226-234.

/**
 * `%g`: six significant digits, trailing zeros removed, exponential notation
 * when the exponent is below -4 or at least the precision, with a signed
 * two-digit exponent.
 */
export function formatG(value: number): string {
  if (value === 0) {
    return '0';
  }
  const precision = 6;
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  if (exponent < -4 || exponent >= precision) {
    const [mantissa, rawExponent] = value.toExponential(precision - 1).split('e');
    const trimmed = mantissa.replace(/\.?0+$/, '');
    const exp = Number(rawExponent);
    const sign = exp < 0 ? '-' : '+';
    return `${trimmed}e${sign}${Math.abs(exp).toString().padStart(2, '0')}`;
  }
  const fixed = value.toPrecision(precision);
  return fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
}

/** `%i`: a float formatted as an integer, truncating toward zero. */
export function formatI(value: number): number {
  return Math.trunc(value);
}

/**
 * Python `str(float)` (`%s` of a float): the shortest round-trip form, with
 * '.0' kept on integral values.
 */
export function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';
  const text = String(value);
  return Number.isInteger(value) && !text.includes('e') ? `${text}.0` : text;
}
