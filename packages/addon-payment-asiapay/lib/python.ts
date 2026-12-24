// Python value formatting shared by the pure ports.

/** Python `str` for the plain values a payment dict can hold. */
export function pythonString(value: unknown): string {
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
