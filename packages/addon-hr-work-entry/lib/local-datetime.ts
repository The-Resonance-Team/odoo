// Timezone helpers for the work entry generation ports.
// Source: Python's zoneinfo datetime semantics as used by
// addons/hr_work_entry/models/hr_version.py (pinned 67611077d3ee):
// .astimezone(tz).date() for the one-day leave split and
// datetime.combine(day, time.min, tzinfo=tz) for plain-date periods.
// Datetimes are Date instants; Odoo's naive UTC values are read as UTC.

import type { CalendarDate } from '@odoo/addon-resource';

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

/** Offset of `timeZone` at `instant`, in milliseconds, positive east of UTC. */
export function timeZoneOffset(instant: Date, timeZone: string): number {
  const wall = wallClockAt(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant at which `timeZone` reads `wall`: Python's
 * `wall.replace(tzinfo=timeZone).astimezone(UTC)`. The offset is looked up
 * twice, from the wall clock read as UTC and from the candidate instant.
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

/** The local calendar day of `instant` in `timeZone`, 'YYYY-MM-DD'. */
export function calendarDateAt(instant: Date, timeZone: string): CalendarDate {
  const wall = wallClockAt(instant, timeZone);
  return `${String(wall.year).padStart(4, '0')}-${String(wall.month).padStart(2, '0')}-${String(wall.day).padStart(2, '0')}`;
}

/** Midnight at the start of `day` in `timeZone`: datetime.combine(day, time.min, tzinfo=tz). */
export function startOfDay(day: CalendarDate, timeZone: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return wallClockToUtc(
    { year, month, day: date, hour: 0, minute: 0, second: 0, millisecond: 0 },
    timeZone,
  );
}
