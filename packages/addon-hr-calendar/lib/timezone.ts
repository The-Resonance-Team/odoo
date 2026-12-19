// Timezone-aware datetime helpers for the hr_calendar ports.
// Odoo works with zoneinfo-aware datetimes; the port resolves timezones
// through Intl (the repo convention) and represents every instant as a Date.
// A "wall" Date carries a local reading in its UTC fields, the naive-datetime
// convention of addon-calendar.
// Source: odoo-old/odoo/tools/date_utils.py (pinned 67611077d3ee) localized
// :103-105, plus the zoneinfo arithmetic of odoo-old/addons/hr_calendar
// (datetime.combine / datetime.replace with tzinfo=ZoneInfo(...)).

import type { CalendarDate } from '@odoo/addon-resource';
import { formatCalendarDate } from '@odoo/addon-resource';

/** A wall-clock reading: the local fields of an instant in a timezone. */
export interface WallParts {
  readonly year: number;
  /** 0-based, like Date. */
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/** A time of day; an absent millisecond keeps the one of the replaced value. */
export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond?: number;
}

/** Python datetime.time.min. */
export const MIN_TIME: TimeOfDay = { hour: 0, minute: 0, second: 0, millisecond: 0 };

/** Python datetime.time.max at JS millisecond resolution (Odoo keeps microseconds). */
export const MAX_TIME: TimeOfDay = { hour: 23, minute: 59, second: 59, millisecond: 999 };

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

/** The wall clock of `instant` in `timeZone`. */
export function wallParts(instant: Date, timeZone: string): WallParts {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year ?? 0,
    month: (values.month ?? 1) - 1,
    day: values.day ?? 1,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
  };
}

/** Offset of `timeZone` at `instant`, in ms, positive east of UTC. */
function offsetAt(instant: Date, timeZone: string): number {
  const parts = wallParts(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The instant at which `timeZone` reads the wall clock carried by `wall`. */
export function wallToInstant(wall: Date, timeZone: string): Date {
  const asUtc = Date.UTC(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
    wall.getUTCMilliseconds(),
  );
  const guess = new Date(asUtc - offsetAt(new Date(asUtc), timeZone));
  return new Date(asUtc - offsetAt(guess, timeZone));
}

/** The calendar day of `instant` in `timeZone`. */
export function wallDate(instant: Date, timeZone: string): CalendarDate {
  const parts = wallParts(instant, timeZone);
  return formatCalendarDate(new Date(Date.UTC(parts.year, parts.month, parts.day)));
}

/** Odoo's `aware_datetime + relativedelta(days=n)`: same wall time, n days later. */
export function addDaysInTimeZone(instant: Date, days: number, timeZone: string): Date {
  const parts = wallParts(instant, timeZone);
  const wall = new Date(
    Date.UTC(
      parts.year,
      parts.month,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      instant.getUTCMilliseconds(),
    ),
  );
  wall.setUTCDate(wall.getUTCDate() + days);
  return wallToInstant(wall, timeZone);
}

/** Odoo's `naive.replace(hour=..., tzinfo=timeZone)`: reinterpret the naive fields. */
export function reinterpretAtWallTime(naive: Date, time: TimeOfDay, timeZone: string): Date {
  const wall = new Date(
    Date.UTC(
      naive.getUTCFullYear(),
      naive.getUTCMonth(),
      naive.getUTCDate(),
      time.hour,
      time.minute,
      time.second,
      time.millisecond ?? naive.getUTCMilliseconds(),
    ),
  );
  return wallToInstant(wall, timeZone);
}

/** Odoo's `datetime.combine(date, time, tzinfo=timeZone)`. */
export function combineWallDateAndTime(
  date: CalendarDate,
  time: TimeOfDay,
  timeZone: string,
): Date {
  const [year, month, day] = date.split('-').map(Number);
  const wall = new Date(0);
  wall.setUTCFullYear(year, month - 1, day);
  wall.setUTCHours(time.hour, time.minute, time.second, time.millisecond ?? 0);
  return wallToInstant(wall, timeZone);
}

/** `strftime('%H:%M')` of an instant in a timezone. */
export function formatTimeHm(instant: Date, timeZone: string): string {
  const parts = wallParts(instant, timeZone);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

/** Python date.weekday(): Monday is 0, Sunday is 6. */
export function weekdayIndex(date: CalendarDate): number {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(0);
  value.setUTCFullYear(year, month - 1, day);
  return (value.getUTCDay() + 6) % 7;
}
