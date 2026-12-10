// Number formatting shared by the hr.holidays pure ports.
// Source: CPython float repr (the shortest round-trip form, always showing a
// decimal point for floats) and C's printf %g used by Python's '%g' format.

/**
 * Python str() of a float: the shortest round-trip form with '.0' kept on
 * integral values. Only the magnitude range of allocation durations is
 * modeled; very large values may use another exponent form than CPython.
 */
export function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';
  const text = String(value);
  return Number.isInteger(value) && !text.includes('e') ? `${text}.0` : text;
}

/**
 * C printf('%g', value) with round-half-to-even ties: at most `precision`
 * significant digits, trailing zeros stripped, exponential form when the
 * exponent is below -4 or at least the precision.
 */
export function formatG(value: number, precision = 6): string {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return '0';
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  if (exponent < -4 || exponent >= precision) {
    const [mantissa, exp] = value.toExponential(precision - 1).split('e');
    const stripped = mantissa.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    const sign = exp.startsWith('-') ? '-' : '+';
    const digits = exp.replace(/^[+-]/, '').padStart(2, '0');
    return `${stripped}e${sign}${digits}`;
  }
  const decimals = Math.max(0, precision - 1 - exponent);
  return value
    .toFixed(decimals)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '');
}

function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/**
 * float_round(value, precision_digits) with the default HALF-UP method
 * (odoo-old/odoo/tools/float_utils.py:57-153): normalize by the inverted
 * rounding factor, tip exact ties with a magnitude-scaled epsilon, round and
 * denormalize. Duplicated from addon-hr, whose float helpers are private.
 */
export function floatRound(value: number, precisionDigits: number): number {
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) return 0;
  const inverted = 1 / roundingFactor;
  const normalized = value * inverted;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  const rounded = roundHalfAwayFromZero(normalized + Math.sign(normalized) * epsilon);
  return rounded / inverted;
}
