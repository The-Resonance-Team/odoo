// Calendar-date and timezone helpers for the lunch ports.
// Sources: odoo-old/odoo/fields.py (Date.context_today,
// Datetime.context_timestamp, Datetime.to_string), odoo/tools/date_utils.py
// (float_to_time) and Python's zoneinfo arithmetic as used by
// lunch.alert._sync_cron, lunch.supplier._sync_cron and the availability
// computes. Dates are 'YYYY-MM-DD'; datetimes are naive UTC
// 'YYYY-MM-DD HH:MM:SS', the repo convention.

import { floatRound } from './numbers';

export type CalendarDate = string;
export type OdooDateTime = string;

/** A wall-clock time of day. */
export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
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
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function toUtcDate(value: CalendarDate): Date {
  const { year, month, day } = parseCalendarDate(value);
  const date = new Date(0);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

/** The UTC calendar day of an instant. */
export function formatCalendarDate(date: Date): CalendarDate {
  return makeCalendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** Odoo assigns a naive UTC datetime to a Date field and keeps its date. */
export const utcCalendarDate = formatCalendarDate;

export function compareCalendarDates(left: CalendarDate, right: CalendarDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** date + relativedelta(days=n). */
export function addCalendarDays(value: CalendarDate, days: number): CalendarDate {
  const date = toUtcDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return formatCalendarDate(date);
}

/** Python date.weekday(): 0 is Monday, 6 is Sunday. */
export function weekdayIndexOf(value: CalendarDate): number {
  return (toUtcDate(value).getUTCDay() + 6) % 7;
}

// --- Timezones (zoneinfo through Intl) ---------------------------------------

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

interface WallClock extends DateParts {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function wallClockAt(instant: Date, timeZone: string): WallClock {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year ?? 0,
    month: values.month ?? 0,
    day: values.day ?? 0,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
  };
}

/** Offset of timeZone at instant in milliseconds, positive east of UTC. */
function timeZoneOffset(instant: Date, timeZone: string): number {
  const wall = wallClockAt(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** fields.Date.context_today(record): the calendar day of instant in timeZone. */
export function calendarDateAt(instant: Date, timeZone: string | null | undefined): CalendarDate {
  const wall = wallClockAt(instant, timeZone || 'UTC');
  return makeCalendarDate(wall.year, wall.month, wall.day);
}

/**
 * datetime.combine(day, time, tzinfo=timeZone) as a UTC instant. The offset is
 * looked up twice, from the wall clock read as UTC and from the candidate.
 */
export function wallClockToUtc(day: CalendarDate, time: TimeOfDay, timeZone: string): Date {
  const { year, month, day: date } = parseCalendarDate(day);
  const asUtc = Date.UTC(year, month - 1, date, time.hour, time.minute, time.second);
  const firstOffset = timeZoneOffset(new Date(asUtc), timeZone);
  const candidate = asUtc - firstOffset;
  const secondOffset = timeZoneOffset(new Date(candidate), timeZone);
  return new Date(secondOffset === firstOffset ? candidate : asUtc - secondOffset);
}

/** Datetime.to_string of a naive UTC instant. */
export function formatOdooDateTime(instant: Date): OdooDateTime {
  return `${formatCalendarDate(instant)} ${pad(instant.getUTCHours())}:${pad(instant.getUTCMinutes())}:${pad(instant.getUTCSeconds())}`;
}

/** Parse a naive UTC Odoo datetime string. */
export function parseOdooDateTime(value: OdooDateTime): Date {
  const match = DATETIME_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid datetime ${JSON.stringify(value)}; expected YYYY-MM-DD HH:MM:SS`);
  }
  return new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6]),
    ),
  );
}

/**
 * odoo.tools.date_utils.float_to_time. Hours are rounded to the minute with
 * float_round HALF-UP; 24.0 is Python's time.max, here 23:59:59 (the second
 * before midnight, microseconds dropped by the wire format).
 */
export function floatToTime(hours: number): TimeOfDay {
  const integral = Math.trunc(hours);
  const fractional = hours - integral;
  let hour = integral;
  let minute = floatRound(60 * fractional, 0);
  if (minute === 60) {
    hour += 1;
    minute = 0;
  }
  if (hour === 24 && minute === 0) return { hour: 23, minute: 59, second: 59 };
  return { hour, minute, second: 0 };
}
