// Numeric helpers reproducing Python semantics that Odoo relies on.

/**
 * Python's `round(value)` with no digits: round to the nearest integer and
 * send exact halves to the nearest even integer. JavaScript's `Math.round`
 * rounds halves away from zero and would differ on e.g. 12.5 (Python 12).
 */
export function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** Python's `divmod(dividend, divisor)` for finite numbers. */
export function divmod(dividend: number, divisor: number): [number, number] {
  const quotient = Math.trunc(dividend / divisor);
  return [quotient, dividend - quotient * divisor];
}

/** Zero-pad an integer to two digits, as Python's `'%02d'`. */
export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}
