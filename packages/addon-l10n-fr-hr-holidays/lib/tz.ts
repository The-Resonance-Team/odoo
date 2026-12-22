// Timezone helpers for the French time off ports.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py _to_utc :2850-2860,
// odoo-old/odoo/tools/date_utils.py float_to_time :77-90 and Python zoneinfo.
// Datetimes are naive UTC values carried as Date (the repo convention) and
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

/** Python's datetime.time, at Date precision. */
export interface ClockTime {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly microsecond: number;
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
    if (part.type !== 'literal') values[part.type] = Number(part.value);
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
 * minutes and Intl reports no milliseconds.
 */
export function timeZoneOffset(instant: Date, timeZone: string): number {
  const wall = wallClockAt(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant at which `timeZone` reads `wall`: Python's
 * `wall.replace(tzinfo=timeZone).astimezone(UTC)`. The offset is looked up
 * twice (from the wall clock read as UTC, then from the candidate instant), so
 * ordinary days are exact; inside a DST fold or gap one of the two possible
 * instants is picked and Python's fold=0 choice is not reproduced.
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
 * `float_to_time` (date_utils.py:77-90): a number of hours as a time of day.
 * Minutes are rounded HALF-UP and carried into the hour; 24:00 is time.max.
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
    return { hour: 23, minute: 59, second: 59, microsecond: 999999 };
  }
  return { hour, minute, second: 0, microsecond: 0 };
}

/** Parse a 'YYYY-MM-DD' day into its numeric parts. */
export function parseCalendarDate(day: CalendarDate): { year: number; month: number; day: number } {
  const [year, month, date] = day.split('-').map(Number);
  return { year, month, day: date };
}

/**
 * `_to_utc` (hr_leave.py:2850-2860): `hour` on `day` in `timeZone`, as a naive
 * UTC datetime. The hour is capped at 24 and float_to_time carries the
 * rounded minutes.
 */
export function zonedDayHourToUtc(day: CalendarDate, hour: number, timeZone: string): Date {
  const time = floatToTime(Math.min(hour, 24));
  const { year, month, day: date } = parseCalendarDate(day);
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

/** The UTC calendar day of an instant, Python's `naive_datetime.date()`. */
export function utcDayOf(instant: Date): CalendarDate {
  return `${String(instant.getUTCFullYear()).padStart(4, '0')}-${String(instant.getUTCMonth() + 1).padStart(2, '0')}-${String(instant.getUTCDate()).padStart(2, '0')}`;
}
