// Calendar-date helpers shared by the resource calendar ports. Odoo dates are
// timezone-less days; the port represents them as UTC-midnight `Date` values
// and does all arithmetic in whole UTC days, so no DST can shift a date.

const MS_PER_DAY = 86_400_000;

/**
 * Odoo's `date.max` sentinel (9999-12-31), used for a recurrence that ends
 * "forever" (`_compute_recurrency_until`,
 * resource_calendar_attendance.py:338-350).
 */
export const MAX_DATE = new Date(Date.UTC(9999, 11, 31));

/** Midnight UTC of the day containing `date`. */
export function startOfDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Whole days since 1970-01-01, the port's integer day index. */
export function dayNumber(date: Date): number {
  return Math.round(startOfDay(date).getTime() / MS_PER_DAY);
}

export function fromDayNumber(day: number): Date {
  return new Date(day * MS_PER_DAY);
}

export function addDays(date: Date, days: number): Date {
  return fromDayNumber(dayNumber(date) + days);
}

export function compareDates(left: Date, right: Date): number {
  return dayNumber(left) - dayNumber(right);
}

export function maxDate(left: Date, right: Date): Date {
  return compareDates(left, right) >= 0 ? left : right;
}

/** The `min` of two optional bounds; `null` means unbounded. */
export function minDate(left: Date | null, right: Date | null): Date | null {
  if (left == null) {
    return right;
  }
  if (right == null) {
    return left;
  }
  return compareDates(left, right) <= 0 ? left : right;
}

/** `fields.Date.to_string`: YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  return startOfDay(date).toISOString().slice(0, 10);
}

/** Python `date.weekday()`: Monday is 0 and Sunday is 6. */
export function weekday(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}
