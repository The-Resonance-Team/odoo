// Python truthiness for field values. Odoo tests `if not value`; in Python 0
// and '' are falsy while NaN is truthy, which JavaScript's Boolean differs on.

/** `bool(value)` for the scalar field values the event_product ports read. */
export function isTruthy(value: boolean | number | string | null | undefined): boolean {
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return value.length > 0;
  return Boolean(value);
}
