// Calendar-date and naive-datetime helpers for the digest ports.
// Source: Python's datetime and dateutil.relativedelta semantics as used by
// odoo-old/addons/digest/models/digest.py (pinned 67611077d3ee):
//   _get_next_run_date  :415-425
//   _compute_timeframes :427-447
//   _check_daily_logs   :540-560
// Dates are 'YYYY-MM-DD' strings naming a calendar day; naive datetimes are
// Date values whose UTC fields are the wall clock (the repo convention).

import type { CalendarDate } from '@odoo/addon-mail';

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

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function calendarDateToUtc(value: CalendarDate): Date {
  const { year, month, day } = parseCalendarDate(value);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date;
}

/** date + relativedelta(days=n). */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = calendarDateToUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return makeCalendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/**
 * date + relativedelta(months=n): month arithmetic with the day clamped to the
 * target month, as dateutil does (January 31 + one month is February 28/29).
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (((total % 12) + 12) % 12) + 1;
  return makeCalendarDate(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  );
}

/** datetime + relativedelta(days=n): exact on the wall clock. */
export function addNaiveDays(value: Date, days: number): Date {
  return new Date(value.getTime() + days * 86_400_000);
}

/** datetime + relativedelta(months=n), keeping the time of day and clamping the day. */
export function addNaiveMonths(value: Date, months: number): Date {
  const year = value.getUTCFullYear();
  const month = value.getUTCMonth();
  const day = value.getUTCDate();
  const total = year * 12 + month + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12;
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth + 1));
  const result = new Date(Date.UTC(2000, targetMonth, targetDay));
  result.setUTCFullYear(targetYear);
  result.setUTCHours(
    value.getUTCHours(),
    value.getUTCMinutes(),
    value.getUTCSeconds(),
    value.getUTCMilliseconds(),
  );
  return result;
}

/** datetime.replace(microsecond=0). */
export function truncateToSecond(value: Date): Date {
  return new Date(Math.floor(value.getTime() / 1000) * 1000);
}

/**
 * fields.Datetime.to_string (odoo-old/odoo/orm/fields_temporal.py:271-280):
 * 'YYYY-MM-DD HH:MM:SS' of the naive datetime's own fields, and False (null)
 * for an unset value.
 */
export function formatOdooDateTime(value: Date | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  const day = makeCalendarDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  return `${day} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}
