// Wall-clock conversions of the hr.attendance ports.
// Source: odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned
// 67611077d3ee)
//   _compute_date        :123-129  (replace(tzinfo=UTC).astimezone(tz).date())
//   _get_localized_times :691-703  (replace(tzinfo=UTC).astimezone(tz).replace(tzinfo=None))
// Datetimes are naive values carried as Date (the repo convention): the UTC
// fields of a naive datetime are its wall clock. Wall-clock reads go through
// Intl, so no timezone database is bundled; the employee timezone is the
// caller's.

import type { CalendarDate } from '@odoo/addon-hr';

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

interface WallClock {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/** The wall clock `instant` reads as in `timeZone`. */
function wallClockAt(instant: Date, timeZone: string): WallClock {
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
  };
}

function naiveFromWallClock(wall: WallClock, millisecond: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(wall.year, wall.month - 1, wall.day);
  date.setUTCHours(wall.hour, wall.minute, wall.second, millisecond);
  return date;
}

/** The calendar day of `instant` in `timeZone`. */
export function localDateOf(instant: Date, timeZone: string): CalendarDate {
  const wall = wallClockAt(instant, timeZone);
  const year = String(wall.year).padStart(4, '0');
  const month = String(wall.month).padStart(2, '0');
  const day = String(wall.day).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * `dt.replace(tzinfo=UTC).astimezone(tz).replace(tzinfo=None)`: the wall clock
 * of `instant` in `timeZone` restamped as a naive datetime. A Date always has
 * an instant, so no DST gap or fold can occur in this direction.
 */
export function naiveLocalDateTime(instant: Date, timeZone: string): Date {
  return naiveFromWallClock(wallClockAt(instant, timeZone), instant.getUTCMilliseconds());
}

/**
 * The inverse of `naiveLocalDateTime`: the instant whose wall clock in
 * `timeZone` is `wallClock` (a Date whose UTC fields are the naive local
 * value), as Python's `local.replace(tzinfo=tz).astimezone(UTC)` resolves it.
 * Two fixed-point passes; a DST gap or fold is not modelled (fold=0 is the
 * only reading), which callers record as unknown.
 */
export function utcFromLocalWallClock(wallClock: Date, timeZone: string): Date {
  const target = wallClock.getTime();
  let instant = target;
  for (let pass = 0; pass < 3; pass += 1) {
    const observed = naiveLocalDateTime(new Date(instant), timeZone).getTime();
    const delta = target - observed;
    if (delta === 0) {
      break;
    }
    instant += delta;
  }
  return new Date(instant);
}
