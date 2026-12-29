// Python value formatting used where Odoo interpolates values into text.
// Python's str() of a missing value is "None", of a boolean "True"/"False";
// JavaScript would print "undefined", "true"/"false". Only scalars are
// reproduced; dict/list formatting stays Python's.

/** Python's str(value) for the scalar values that reach messages and headers. */
export function pythonText(value: unknown): string {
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
  if (typeof value === 'number' || typeof value === 'bigint') {
    return String(value);
  }
  return JSON.stringify(value) ?? String(value);
}
