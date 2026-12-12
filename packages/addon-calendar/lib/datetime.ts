// Naive-UTC datetime and timezone wall-clock helpers shared by the calendar
// ports. The repo convention: Odoo naive datetimes are Date values whose UTC
// fields carry the wall clock, and timezones resolve through Intl.
// Source: odoo-old/odoo/fields.py (pinned 67611077d3ee)
//   Datetime.to_string :9215-9224
//   Date.to_string     :9145-9154

import type { CalendarDate } from '@odoo/addon-mail';

const formatters = new Map<string, Intl.DateTimeFormat>();

function timeFormatter(timeZone: string): Intl.DateTimeFormat {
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

/** The wall clock of `instant` in `timeZone`: year, month (0-based), day, h, m, s. */
export function wallParts(
  instant: Date,
  timeZone: string,
): readonly [number, number, number, number, number, number] {
  const values: Record<string, number> = {};
  for (const part of timeFormatter(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return [
    values.year ?? 0,
    (values.month ?? 1) - 1,
    values.day ?? 1,
    values.hour ?? 0,
    values.minute ?? 0,
    values.second ?? 0,
  ];
}

/** Offset of `timeZone` at `instant`, in ms, positive east of UTC. */
function timeZoneOffset(instant: Date, timeZone: string): number {
  const [year, month, day, hour, minute, second] = wallParts(instant, timeZone);
  const asUtc = Date.UTC(year, month, day, hour, minute, second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Offset in effect for the wall clock reading carried by `wall` (naive UTC Date). */
export function wallOffset(wall: Date, timeZone: string): number {
  const asUtc = Date.UTC(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
  );
  return timeZoneOffset(new Date(asUtc), timeZone);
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
  return new Date(asUtc - wallOffset(wall, timeZone));
}

/** `fields.Datetime.to_string`: 'YYYY-MM-DD HH:MM:SS' in UTC. */
export function formatNaiveDatetime(value: Date): string {
  const iso = value.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}

/** `fields.Date.to_string`: 'YYYY-MM-DD' of a naive-UTC value. */
export function formatUtcDate(value: Date): CalendarDate {
  return value.toISOString().slice(0, 10);
}
