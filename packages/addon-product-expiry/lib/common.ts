// Shared helpers for the product-expiry ports.
// Source: odoo-old/addons/product_expiry/models/ (pinned 67611077d3ee) and
// CPython value semantics.

/**
 * Python truthiness for the plain values an Odoo field can hold: False, None,
 * 0, '' and empty containers are falsy, everything else (including NaN) is
 * truthy. An Odoo recordset is modelled by its id or null.
 */
export function isOdooTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (value === true) return true;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'bigint') return value !== 0n;
  if (typeof value === 'string') return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (value instanceof Map || value instanceof Set) return value.size > 0;
  return true;
}

/** Python `int(string)` for the digit strings the date-format guess feeds it. */
export function pythonInt(value: string): number {
  if (!/^[+-]?\d+$/.test(value)) {
    throw new Error(`invalid literal for int() with base 10: ${JSON.stringify(value)}`);
  }
  return Number(value);
}
