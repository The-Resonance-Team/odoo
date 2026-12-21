// Python `int()` for the values Odoo casts from query strings and URL ports.
// Source: addons/payment/controllers/portal.py:515-527 (`_cast_as_int`) and
// urllib.parse.SplitResult.port.
//
// Only the common textual forms are reproduced: surrounding whitespace,
// an optional sign and single underscores between ASCII digits. Unicode
// decimal digits and integers beyond Number.MAX_SAFE_INTEGER are not
// preserved (docs/diff/website-payment.md).

/**
 * Cast a value as Python's `int()` would, or return null when it raises
 * (`TypeError`, `ValueError` or `OverflowError`).
 */
export function castAsInt(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return Math.trunc(value);
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^[+-]?\d(?:_?\d)*$/.test(trimmed)) return null;
  const parsed = Number(trimmed.replaceAll('_', ''));
  return Number.isFinite(parsed) ? parsed : null;
}
