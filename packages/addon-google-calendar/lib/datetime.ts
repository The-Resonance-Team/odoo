// Naive-UTC datetime helpers shared by the Google Calendar ports.
// The repo convention: Odoo naive datetimes are Date values whose UTC fields
// carry the wall clock.
// Source: odoo-old/addons/google_calendar (pinned 67611077d3ee) and
// odoo-old/odoo/fields.py Datetime.to_string.

import type { CalendarDate } from '@odoo/addon-mail';

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/**
 * `parse(value).astimezone(datetime.UTC).replace(tzinfo=None)` as used by
 * `calendar.event._odoo_values` (calendar_event.py:242-243): an RFC3339
 * dateTime becomes a naive-UTC Date. A date-only value is midnight.
 */
export function parseGoogleDateTime(value: string): Date {
  const instant = new Date(value);
  return new Date(
    Date.UTC(
      instant.getUTCFullYear(),
      instant.getUTCMonth(),
      instant.getUTCDate(),
      instant.getUTCHours(),
      instant.getUTCMinutes(),
      instant.getUTCSeconds(),
      instant.getUTCMilliseconds(),
    ),
  );
}

/** `parse(value)` for a Google date (`YYYY-MM-DD`), at UTC midnight. */
export function parseGoogleDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

/** `.replace(hour=hour)` on a naive datetime. */
export function atHour(value: Date, hour: number): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), hour));
}

/** dateutil's `relativedelta(days=days)` on a naive datetime. */
export function addDays(value: Date, days: number): Date {
  const result = new Date(value.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

/** The UTC calendar date of a naive datetime, as `YYYY-MM-DD`. */
export function formatDate(value: Date): CalendarDate {
  return `${pad(value.getUTCFullYear(), 4)}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

/** `fields.Datetime.to_string`: `YYYY-MM-DD HH:MM:SS`, UTC. */
export function formatNaiveDateTime(value: Date): string {
  return `${formatDate(value)} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

/** `datetime.isoformat()` on a naive datetime: `YYYY-MM-DDTHH:MM:SS`. */
export function formatIsoDateTime(value: Date): string {
  return `${formatDate(value)}T${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

/**
 * `self.start.replace(tzinfo=datetime.UTC).isoformat()`
 * (calendar_event.py:376-377): `YYYY-MM-DDTHH:MM:SS+00:00`.
 */
export function formatIsoWithUtcOffset(value: Date): string {
  return `${formatIsoDateTime(value)}+00:00`;
}

/** `datetime.isoformat()` compacted for Google recurrence ids: `YYYYMMDDTHHMMSS`. */
export function formatCompactIso(value: Date): string {
  return formatIsoDateTime(value).replaceAll('-', '').replaceAll(':', '');
}

/**
 * Python's `str()` for the numbers Odoo interpolates: an integer-valued float
 * keeps one decimal (`1.0`), an integer has none (`15`).
 */
export function formatPythonNumber(value: number, forceFloat = false): string {
  if (forceFloat || !Number.isInteger(value)) {
    return Number.isInteger(value) ? `${value}.0` : String(value);
  }
  return String(value);
}

/** Structural equality for JSON-shaped values (Python `==` on dicts). */
export function deepEqual(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true;
  }
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length && left.every((item, index) => deepEqual(item, right[index]))
    );
  }
  if (left && right && typeof left === 'object' && typeof right === 'object') {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    if (
      leftKeys.length !== rightKeys.length ||
      leftKeys.some((key, index) => key !== rightKeys[index])
    ) {
      return false;
    }
    return leftKeys.every((key) =>
      deepEqual((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]),
    );
  }
  return false;
}
