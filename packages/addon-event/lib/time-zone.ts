// Wall-clock helpers for the event date computes.
// Source: Python zoneinfo semantics as used by
// odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee):
// `fields.Datetime.context_timestamp` returns the naive datetime converted to
// the record timezone. Datetimes are Date instants; Odoo's naive UTC values
// are read as UTC.

import type { CalendarDate } from '@odoo/addon-mail';

export interface CalendarDay {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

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

/** The calendar day `instant` reads as in `timeZone`. */
export function calendarDayInTimeZone(
  instant: Date,
  timeZone: string | null | undefined,
): CalendarDay {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone || 'UTC').formatToParts(instant)) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }
  return { year: values.year ?? 0, month: values.month ?? 0, day: values.day ?? 0 };
}

/** The calendar day `instant` reads as in `timeZone`, as a repo CalendarDate. */
export function calendarDateInTimeZone(instant: Date, timeZone?: string | null): CalendarDate {
  const day = calendarDayInTimeZone(instant, timeZone);
  return `${String(day.year).padStart(4, '0')}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`;
}

function utcMillis(day: CalendarDay): number {
  const date = new Date(Date.UTC(2000, day.month - 1, day.day));
  date.setUTCFullYear(day.year);
  return date.getTime();
}

/** Whole days from `from` to `to` (to - from), like a Python date subtraction. */
export function daysBetween(from: CalendarDay, to: CalendarDay): number {
  return Math.round((utcMillis(to) - utcMillis(from)) / 86_400_000);
}

/** Month of `day + relativedelta(months=+1)`; only the month is read. */
export function monthAfter(day: CalendarDay): number {
  return (day.month % 12) + 1;
}

/** The UTC calendar fields of a naive datetime. */
export function utcCalendarDay(instant: Date): CalendarDay {
  return {
    year: instant.getUTCFullYear(),
    month: instant.getUTCMonth() + 1,
    day: instant.getUTCDate(),
  };
}
