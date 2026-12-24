// Python string semantics for the lengths and slices Odoo applies to PayPal
// payload values: Python indexes by code point, JavaScript by UTF-16 unit.

/** Python `len(value)`: the number of code points. */
export function codePointLength(value: string): number {
  return [...value].length;
}

/** Python `value[:max]`: a prefix of at most `max` code points. */
export function truncateCodePoints(value: string, max: number): string {
  if (max <= 0) return '';
  return [...value].slice(0, max).join('');
}
