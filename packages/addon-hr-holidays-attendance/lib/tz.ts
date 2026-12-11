// Local wall-clock helpers for the ports that need an employee timezone.
// Source: Python's zoneinfo semantics as used by
// odoo-old/addons/hr_holidays_attendance/models/hr_employee.py:15-22 and
// hr_version.py:101,115-121 (pinned 67611077d3ee).
// Datetimes are naive UTC values carried as Date (the repo convention) and
// calendar days are 'YYYY-MM-DD' strings; wall-clock arithmetic goes through
// Intl, so no timezone database is bundled. The same helper lives privately in
// addon-hr-holidays; package boundaries forbid importing its internals.

import { formatCalendarDate, utcStartOfDay } from '@odoo/addon-resource';
import type { CalendarDate } from '@odoo/addon-resource';

/** One clock reading: a day and a time of day, without a timezone. */
export interface WallClock {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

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

/** The wall clock `instant` reads as in `timeZone`. */
export function wallClockAt(instant: Date, timeZone: string): WallClock {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }
  return {
    year: values.year ?? 0,
    month: values.month ?? 0,
    day: values.day ?? 0,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
    millisecond: instant.getUTCMilliseconds(),
  };
}

/** The calendar day `instant` reads as on the wall clock of `timeZone`: `dt.astimezone(tz).date()`. */
export function localDayOf(instant: Date, timeZone: string): CalendarDate {
  const wall = wallClockAt(instant, timeZone);
  const date = new Date(0);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  date.setUTCFullYear(wall.year, wall.month - 1, wall.day);
  date.setUTCHours(0, 0, 0, 0);
  return formatCalendarDate(date);
}

/**
 * Offset of `timeZone` at `instant`, in milliseconds, positive east of UTC.
 * The instant is truncated to the second: an offset is a whole number of
 * minutes and the wall clock Intl reports has no milliseconds.
 */
export function timeZoneOffset(instant: Date, timeZone: string): number {
  const wall = wallClockAt(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant at which `timeZone` reads `wall`: Python's
 * `wall.replace(tzinfo=timeZone).astimezone(UTC)`.
 *
 * The offset is looked up twice, from the wall clock read as UTC and then from
 * the candidate instant, so ordinary days are exact. Inside a DST fold or gap
 * the result picks one of the two possible instants; Python's `fold=0` choice
 * is not reproduced there (marked unknown in docs/diff/hr-holidays-attendance.md).
 */
export function wallClockToUtc(wall: WallClock, timeZone: string): Date {
  const asUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
    wall.millisecond,
  );
  const firstOffset = timeZoneOffset(new Date(asUtc), timeZone);
  const candidate = new Date(asUtc - firstOffset);
  const secondOffset = timeZoneOffset(candidate, timeZone);
  return new Date(asUtc - secondOffset);
}

/** Midnight local time of `day` as a UTC instant: `datetime.combine(day, time.min, tzinfo=tz)`. */
export function localDayStart(day: CalendarDate, timeZone: string): Date {
  const date = utcStartOfDay(day);
  return wallClockToUtc(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: 0,
      minute: 0,
      second: 0,
      millisecond: 0,
    },
    timeZone,
  );
}

/**
 * End of `day` local time as a UTC instant: `datetime.combine(day, time.max, tzinfo=tz)`.
 * Python's time.max carries microseconds (23:59:59.999999); a Date has
 * milliseconds, so the port stops at 23:59:59.999.
 */
export function localDayEnd(day: CalendarDate, timeZone: string): Date {
  const date = utcStartOfDay(day);
  return wallClockToUtc(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: 23,
      minute: 59,
      second: 59,
      millisecond: 999,
    },
    timeZone,
  );
}

/**
 * `now_tz.replace(day=1, hour=0, minute=0, second=0, microsecond=0).astimezone(UTC)`
 * (hr_employee.py:19-21): the first instant of the current month in `timeZone`.
 */
export function startOfLocalMonth(instant: Date, timeZone: string): Date {
  const wall = wallClockAt(instant, timeZone);
  return wallClockToUtc(
    { ...wall, day: 1, hour: 0, minute: 0, second: 0, millisecond: 0 },
    timeZone,
  );
}

/** Python's `round(value, digits)`: halves round to even. */
export function pythonRound(value: number, digits = 0): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  const rounded =
    fraction > 0.5 ? floor + 1 : fraction < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;
  return rounded / factor;
}
