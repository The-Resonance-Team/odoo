// Calendar-date helpers shared by the project ports.
// Dates are 'YYYY-MM-DD' strings naming a real calendar day: Odoo fields.Date
// values are dates without a time or timezone. The arithmetic reproduces
// Python's datetime.date and dateutil.relativedelta, which the recurrence
// delta relies on.
// Source: Python's datetime.date and dateutil.relativedelta.

/** A calendar day in ISO form, 'YYYY-MM-DD'. */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Days in a month, with the Gregorian leap rule Python's calendar uses. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  ) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return parts;
}

function toUtc(value: CalendarDate): Date {
  const { year, month, day } = parseCalendarDate(value);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date;
}

function fromUtc(value: Date): CalendarDate {
  const year = String(value.getUTCFullYear()).padStart(4, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Python date comparison, which is the lexicographic order of ISO dates. */
export function compareCalendarDates(left: CalendarDate, right: CalendarDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** date + timedelta(days=n), also relativedelta(days=n). */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = toUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/**
 * date + relativedelta(months=n): the month count is normalized into years
 * and months, and the day is clamped to the target month's last day
 * (Jan 31 + 1 month is Feb 28 or 29, not Mar 3).
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12 + 1;
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return `${String(targetYear).padStart(4, '0')}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
}

/** date + relativedelta(years=n); relativedelta normalizes a year to 12 months. */
export function addYears(value: CalendarDate, years: number): CalendarDate {
  return addMonths(value, years * 12);
}
