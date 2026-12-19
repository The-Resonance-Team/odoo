// Pure ISO-date arithmetic shared by the working-location modules. Dates are
// `YYYY-MM-DD` strings and weekdays follow Python's `date.weekday()` (Monday is
// 0), the way Odoo indexes its day list.

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parseIsoDate(isoDate: string): DateParts {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) {
    throw new RangeError(`Invalid ISO date: ${isoDate}`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Python's `%`: the result takes the sign of the divisor (always 0..6 here). */
export function pythonModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Python's `date.weekday()`: Monday is 0 and Sunday is 6. */
export function weekdayIndex(isoDate: string): number {
  const { year, month, day } = parseIsoDate(isoDate);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

/** Shift an ISO date by a number of days. */
export function addDays(isoDate: string, days: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
