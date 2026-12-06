// Helpers for Python value semantics that differ from JavaScript.

/**
 * Python truthiness for the primitive values Odoo fields hold.
 * Unlike JavaScript, NaN is truthy and null/False/0/'' are falsy.
 */
export function isFalsy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return true;
  if (typeof value === 'number') return value === 0;
  if (typeof value === 'string') return value.length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}

/** Python `value or fallback` for the primitive values Odoo fields hold. */
export function orDefault<T>(value: T, fallback: T): T {
  return isFalsy(value) ? fallback : value;
}
