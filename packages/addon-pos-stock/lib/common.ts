// Shared pure helpers for the pos_stock port: Odoo float comparisons and
// plain date arithmetic. Nothing here depends on the ORM or a browser.

/**
 * Round to a precision, half away from zero, like Odoo's default
 * `float_round` (HALF-UP).
 */
export function roundTo(value: number, precision: number): number {
  if (!precision) {
    return value;
  }
  const sign = value < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(value) / precision) * precision;
}

/** Odoo `float_is_zero`: zero once rounded to the given precision. */
export function isZero(value: number, precision: number): boolean {
  return roundTo(value, precision) === 0;
}

/** Odoo `float_compare`: -1, 0 or 1 after rounding. */
export function floatCompare(a: number, b: number, precision: number): -1 | 0 | 1 {
  const difference = roundTo(a - b, precision);
  if (difference > 0) {
    return 1;
  }
  if (difference < 0) {
    return -1;
  }
  return 0;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

/** Midnight UTC of a YYYY-MM-DD date, in milliseconds. */
export function dateToUtcMs(date: string): number {
  const match = DATE_PATTERN.exec(date);
  if (!match) {
    throw new Error(`Invalid date: ${date}`);
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Odoo naive datetime string "YYYY-MM-DD HH:mm:ss", in UTC. */
export function formatUtcDateTime(ms: number): string {
  const date = new Date(ms);
  const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  return `${day} ${time}`;
}

/**
 * Convert a local wall-clock instant to UTC by removing a timezone offset
 * (east of UTC positive), the arithmetic behind `astimezone(UTC)`.
 */
export function applyUtcOffset(ms: number, offsetMinutes: number): number {
  return ms - offsetMinutes * 60_000;
}

/** An Odoo x2many command: [operation, id, values]. */
export type OdooCommand = [number, number, Record<string, unknown>];
