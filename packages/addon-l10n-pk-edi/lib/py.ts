// Python value semantics used where the Odoo source relies on them.
// Source: odoo-old/odoo/ (Python 3) at Odoo 20 commit 67611077d3ee.
// JavaScript differs on empty containers and on None: an empty dict is truthy
// there and null stringifies as 'null'. These helpers keep the ported branches
// and messages identical to the Python originals.

/**
 * Python truthiness: None, False, 0, '' and empty containers are false.
 * NaN is truthy in Python, and so here.
 */
export function pyTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'string') {
    return value.length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value as object).length > 0;
  }
  return true;
}

/**
 * `str(value)` for the scalar values Odoo interpolates into messages: None
 * prints 'None' and booleans 'True'/'False'. JavaScript cannot tell 1 from
 * 1.0, so an integral number prints without the float's '.0'.
 */
export function pyStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(Math.trunc(value)) : String(value);
  }
  return String(value);
}
