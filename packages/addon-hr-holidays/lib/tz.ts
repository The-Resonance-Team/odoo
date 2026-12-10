// Timezone helpers for the hr.leave ports.
// Source: odoo-old/odoo/tools/date_utils.py (float_to_time :77-90,
// convert_timezone :530-544) and Python's zoneinfo datetime semantics.
// Datetimes are naive UTC values carried as Date (the repo convention), and
// calendar days are 'YYYY-MM-DD' strings. Wall-clock arithmetic goes through
// Intl, so no timezone database is bundled.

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

/** Python's `datetime.time.max` (23:59:59.999999), the 24-hour edge of float_to_time. */
export interface ClockTime {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly microsecond: number;
}

const TIME_MAX: ClockTime = { hour: 23, minute: 59, second: 59, microsecond: 999999 };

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

/**
 * Offset of `timeZone` at `instant`, in milliseconds, positive east of UTC.
 * The instant is truncated to the second: an offset is a whole number of
 * minutes, and the wall clock Intl reports has no milliseconds.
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
 * The offset is looked up twice, from the wall clock read as UTC and then
 * from the candidate instant, so ordinary days are exact. Inside a DST fold
 * or gap the result picks one of the two possible instants; Python's
 * `fold=0` choice is not reproduced there (see docs/diff/hr-holidays-leave.md).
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
  const candidate = asUtc - firstOffset;
  const secondOffset = timeZoneOffset(new Date(candidate), timeZone);
  return new Date(secondOffset === firstOffset ? candidate : asUtc - secondOffset);
}

/**
 * `naive - timeZone.utcoffset(naive)`: the wall clock restamped as if it were
 * UTC. This is the arithmetic of `_get_request_date_hours` (hr_leave.py:490),
 * not a real timezone conversion: the naive value is read as a wall clock of
 * `timeZone`.
 */
export function wallClockAsUtc(naive: Date, timeZone: string): Date {
  return new Date(naive.getTime() - timeZoneOffset(naive, timeZone));
}

/**
 * `convert_timezone` (date_utils.py:530-544): read `utcNaive` as an instant,
 * show its wall clock in `tzFrom`, and stamp that wall clock in `tzTo`.
 * Odoo's astimezone on a naive value uses the server timezone; the server runs
 * in UTC, which is the assumption here.
 */
export function convertTimezone(utcNaive: Date, tzFrom: string, tzTo: string): Date {
  return wallClockToUtc(wallClockAt(utcNaive, tzFrom), tzTo);
}

/**
 * `float_to_time` (date_utils.py:77-90): a number of hours as a time of day.
 * The minutes are rounded HALF-UP and carried into the hour; 24:00 becomes
 * `time.max`.
 */
export function floatToTime(hours: number): ClockTime {
  const integral = Math.trunc(hours);
  const fractional = hours - integral;
  let hour = integral;
  let minute = Math.round(60 * fractional);
  if (minute === 60) {
    hour += 1;
    minute = 0;
  }
  if (hour === 24 && minute === 0) {
    return TIME_MAX;
  }
  return { hour, minute, second: 0, microsecond: 0 };
}

/** Parse a 'YYYY-MM-DD' day into its numeric parts. */
export function dayParts(day: CalendarDate): { year: number; month: number; day: number } {
  const [year, month, date] = day.split('-').map(Number);
  return { year, month, day: date };
}

/**
 * `_to_utc` (hr_leave.py:2850-2860): `hour` on `day` in `timeZone`, as a naive
 * UTC datetime. Odoo caps the hour at 24 and float_to_time carries the
 * rounded minutes.
 */
export function zonedDayHourToUtc(day: CalendarDate, hour: number, timeZone: string): Date {
  const time = floatToTime(Math.min(hour, 24));
  const { year, month, day: date } = dayParts(day);
  return wallClockToUtc(
    {
      year,
      month,
      day: date,
      hour: time.hour,
      minute: time.minute,
      second: time.second,
      millisecond: Math.floor(time.microsecond / 1000),
    },
    timeZone,
  );
}

/** The calendar day of `instant` in `timeZone`. */
export function calendarDateAt(instant: Date, timeZone: string): CalendarDate {
  const wall = wallClockAt(instant, timeZone);
  return `${String(wall.year).padStart(4, '0')}-${String(wall.month).padStart(2, '0')}-${String(wall.day).padStart(2, '0')}`;
}

/** Drop the sub-second part, Python's `replace(microsecond=0)` at Date resolution. */
export function truncateToSecond(instant: Date): Date {
  return new Date(Math.floor(instant.getTime() / 1000) * 1000);
}
