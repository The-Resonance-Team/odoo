// Scalar conversions that keep Python's string semantics in the port.
// The Odoo code interpolates ORM values into XML text and messages, where
// None becomes 'None', False becomes 'False' and True becomes 'True'.

/**
 * Python bool() for the values met in this port: None, False, 0, '' and empty
 * containers are false; NaN and every other number are true.
 */
export function pythonTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === 0 || value === '') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return true;
}

/** Python str() for the scalar values met in this port. */
export function pythonStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}
