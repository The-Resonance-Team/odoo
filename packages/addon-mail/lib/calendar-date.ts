// Calendar-date helpers for the mail activity ports.
// Dates are 'YYYY-MM-DD' strings naming a real calendar day, the repo
// convention; Odoo fields.Date values are dates without a time or timezone.
// Sources: odoo-old/odoo/fields.py (Date.context_today) and Python's datetime.

/** A calendar day in ISO form, 'YYYY-MM-DD'. */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Length of a month, with the Gregorian leap-year rule. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

export function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return { year, month, day };
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function toUtc(value: CalendarDate): Date {
  const { year, month, day } = parseCalendarDate(value);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date;
}

function fromUtc(value: Date): CalendarDate {
  return makeCalendarDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

/** Whole days from `left` to `right` (right - left); negative when right is earlier. */
export function daysBetween(left: CalendarDate, right: CalendarDate): number {
  return Math.round((toUtc(right).getTime() - toUtc(left).getTime()) / 86_400_000);
}

/** date + relativedelta(days=n). */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = toUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/**
 * date + relativedelta(months=n): month arithmetic with the day clamped to the
 * target month, as dateutil does (January 31 + one month is February 28/29).
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const totalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return makeCalendarDate(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  );
}

/**
 * `fields.Date.context_today(record.with_context(tz=timeZone))`
 * (odoo-old/odoo/fields.py): the calendar date of `instant` in the user's
 * timezone. Odoo localizes the naive server-local `datetime.now()` as if it
 * were UTC; here `instant` is a real instant. An absent timezone falls back to
 * UTC, Odoo's no-timezone case.
 */
export function getCalendarDateInTimeZone(instant: Date, timeZone?: string | null): CalendarDate {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  let year = 0;
  let month = 0;
  let day = 0;
  for (const part of formatter.formatToParts(instant)) {
    if (part.type === 'year') {
      year = Number(part.value);
    } else if (part.type === 'month') {
      month = Number(part.value);
    } else if (part.type === 'day') {
      day = Number(part.value);
    }
  }
  return makeCalendarDate(year, month, day);
}

/**
 * The UTC calendar date of an instant: Odoo assigns `fields.Datetime.now()`
 * (naive UTC) to a Date field, which keeps the datetime's date.
 */
export function utcCalendarDate(instant: Date): CalendarDate {
  return makeCalendarDate(
    instant.getUTCFullYear(),
    instant.getUTCMonth() + 1,
    instant.getUTCDate(),
  );
}
