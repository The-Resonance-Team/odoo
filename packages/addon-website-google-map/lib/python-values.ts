// Python value conversions used by the website_google_map controller port.
// Source: odoo-old/addons/website_google_map/controllers/main.py:36-43 and
// :60-61, which rely on Python's int() and str(float) semantics.

const PYTHON_INT_LITERAL = /^[+-]?\d(?:_?\d)*$/;

// Python int(value, 10): surrounding whitespace and a sign are accepted, and
// single underscores may separate digits (PEP 515). Values above the safe
// integer range lose precision because this port uses JS numbers; Odoo ids
// and limits never come close to it. Non-ASCII decimal digits are not
// recognised, a documented gap in docs/diff/website-google-map.md.
export function parsePythonInt(value: string): number {
  const literal = value.trim();
  if (!PYTHON_INT_LITERAL.test(literal)) {
    throw new Error(`invalid literal for int() with base 10: '${value}'`);
  }
  return Number(literal.replaceAll('_', ''));
}

// Python str(float): the shortest round-tripping decimal, in fixed notation
// for decimal exponents -4 to 15 and scientific notation (two-digit exponent)
// outside that range. JS Number#toString yields the same shortest digits but
// switches notation at different thresholds, so the digits are re-rendered.
export function formatPythonFloat(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Object.is(value, -0)) return '-0.0';
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  const [mantissa, exponentPart] = absolute.toString().split('e');
  const exponent = exponentPart === undefined ? 0 : Number(exponentPart);
  const [integerPart, fractionPart = ''] = mantissa.split('.');
  const allDigits = integerPart + fractionPart;
  const firstSignificant = allDigits.search(/[1-9]/);
  if (firstSignificant === -1) return sign + '0.0';
  const digits = allDigits.slice(firstSignificant).replace(/0+$/, '');
  const decimalExponent = integerPart.length - firstSignificant - 1 + exponent;
  if (decimalExponent >= -4 && decimalExponent < 16) {
    if (decimalExponent >= 0) {
      const integerDigits = digits.slice(0, decimalExponent + 1).padEnd(decimalExponent + 1, '0');
      const fractionDigits = digits.slice(decimalExponent + 1);
      return sign + integerDigits + '.' + (fractionDigits || '0');
    }
    return sign + '0.' + '0'.repeat(-decimalExponent - 1) + digits;
  }
  const scientificMantissa = digits.length > 1 ? digits[0] + '.' + digits.slice(1) : digits[0];
  const scientificSign = decimalExponent < 0 ? '-' : '+';
  const scientificExponent = String(Math.abs(decimalExponent)).padStart(2, '0');
  return sign + scientificMantissa + 'e' + scientificSign + scientificExponent;
}
