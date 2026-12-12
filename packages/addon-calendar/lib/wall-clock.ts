// Wall-clock helpers shared by the calendar mail ports.
// Source: CPython datetime semantics as used by
// odoo-old/addons/calendar/models/calendar_event.py (pinned 67611077d3ee)
//   _get_activity_deadline_from_start :1631-1643
// and odoo-old/addons/calendar/models/mail_activity.py
//   write                            :14-33
// Datetimes are naive values carried as Date (the repo convention): the UTC
// fields of a naive datetime are its wall clock. Wall-clock reads go through
// Intl, so no timezone database is bundled; the user timezone is the caller's.

import type { CalendarDate } from '@odoo/addon-mail';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * The calendar day of the instant `naiveUtc` reads as in `timeZone`:
 * `naive.replace(tzinfo=UTC).astimezone(tz).date()`.
 */
export function localCalendarDate(naiveUtc: Date, timeZone: string): CalendarDate {
  let year = 0;
  let month = 0;
  let day = 0;
  for (const part of formatterFor(timeZone).formatToParts(naiveUtc)) {
    if (part.type === 'year') {
      year = Number(part.value);
    } else if (part.type === 'month') {
      month = Number(part.value);
    } else if (part.type === 'day') {
      day = Number(part.value);
    }
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * The calendar day of a naive datetime's own fields: Python's `dt.date()`
 * without any timezone conversion.
 */
export function naiveCalendarDate(naive: Date): CalendarDate {
  return `${String(naive.getUTCFullYear()).padStart(4, '0')}-${String(naive.getUTCMonth() + 1).padStart(2, '0')}-${String(naive.getUTCDate()).padStart(2, '0')}`;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function calendarDateToUtc(value: CalendarDate): number {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return date.getTime();
}

/** Whole days from `from` to `to` (`to - from`), negative when `to` is earlier. */
export function calendarDateDiff(from: CalendarDate, to: CalendarDate): number {
  return Math.round((calendarDateToUtc(to) - calendarDateToUtc(from)) / 86_400_000);
}

/**
 * A naive datetime shifted by whole days: Python's
 * `datetime + timedelta(days=n)`, which is exact 24-hour arithmetic.
 */
export function addDaysToNaive(naive: Date, days: number): Date {
  return new Date(naive.getTime() + days * 86_400_000);
}
