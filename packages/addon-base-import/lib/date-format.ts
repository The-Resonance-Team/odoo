// Python strftime formatting and Odoo's Date/Datetime.from_string helpers.

import {
  DATE_FORMAT,
  DATETIME_FORMAT,
  daysInMonth,
  isDateTimeParts,
  MONTHS_ABBR,
  MONTHS_FULL,
  type DateParts,
  type DateTimeParts,
} from './date-parts';
import { strptime } from './strptime';

function pad(value: number, width: number, fill = '0'): string {
  return String(value).padStart(width, fill);
}

function dayOfYear(parts: DateTimeParts): number {
  let total = parts.day;
  for (let month = 1; month < parts.month; month += 1) total += daysInMonth(parts.year, month);
  return total;
}

/**
 * Formats with a Python strftime `format` for %Y %y %m %d %H %I %M %S %f %j %p
 * %b %B %a %A %%. Unknown directives are kept literally.
 */
export function strftime(parts: DateTimeParts, format: string): string {
  let out = '';
  for (let index = 0; index < format.length; index += 1) {
    const char = format[index];
    if (char !== '%') {
      out += char;
      continue;
    }
    const directive = format[index + 1];
    index += 1;
    switch (directive) {
      case 'Y':
        out += pad(parts.year, 4);
        break;
      case 'y':
        out += pad(parts.year % 100, 2);
        break;
      case 'm':
        out += pad(parts.month, 2);
        break;
      case 'd':
        out += pad(parts.day, 2);
        break;
      case 'H':
        out += pad(parts.hour, 2);
        break;
      case 'I':
        out += pad(parts.hour % 12 || 12, 2);
        break;
      case 'M':
        out += pad(parts.minute, 2);
        break;
      case 'S':
        out += pad(parts.second, 2);
        break;
      case 'f':
        out += pad(parts.microsecond, 6);
        break;
      case 'p':
        out += parts.hour < 12 ? 'AM' : 'PM';
        break;
      case 'j':
        out += pad(dayOfYear(parts), 3);
        break;
      case 'b':
        out += MONTHS_ABBR[parts.month - 1].replace(/^./, (c) => c.toUpperCase());
        break;
      case 'B':
        out += MONTHS_FULL[parts.month - 1].replace(/^./, (c) => c.toUpperCase());
        break;
      case '%':
        out += '%';
        break;
      default:
        out += `%${directive ?? ''}`;
    }
  }
  return out;
}

/**
 * Port of `fields.Date.from_string` / `to_date`: a date object is kept, a
 * string is cut to 10 characters and parsed with %Y-%m-%d.
 *
 * Odoo 20 source: odoo/orm/fields_temporal.py:158-183.
 */
export function dateFromString(
  value: string | DateParts | DateTimeParts | null | undefined,
): DateParts | null {
  if (!value) return null;
  if (typeof value !== 'string') {
    return { year: value.year, month: value.month, day: value.day };
  }
  const parsed = strptime(value.slice(0, 10), DATE_FORMAT);
  return { year: parsed.year, month: parsed.month, day: parsed.day };
}

/**
 * Port of `fields.Datetime.from_string` / `to_datetime`: a naive datetime is
 * kept, a date becomes midnight, a string is parsed with the server datetime
 * format truncated to its length minus two (partial values such as 2020-04).
 *
 * Odoo 20 source: odoo/orm/fields_temporal.py:240-268.
 */
export function datetimeFromString(
  value: string | DateParts | DateTimeParts | null | undefined,
): DateTimeParts | null {
  if (!value) return null;
  if (typeof value !== 'string') {
    if (isDateTimeParts(value)) return { ...value };
    return {
      year: value.year,
      month: value.month,
      day: value.day,
      hour: 0,
      minute: 0,
      second: 0,
      microsecond: 0,
    };
  }
  return strptime(value, DATETIME_FORMAT.slice(0, value.length - 2));
}

function partsInTimeZone(instant: Date, timeZone: string): DateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
    microsecond: 0,
  };
}

function wallTimeAsMs(parts: DateTimeParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function sameWallTime(left: DateTimeParts, right: DateTimeParts): boolean {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second
  );
}

/**
 * Converts a naive wall time in an IANA time zone to UTC, like
 * `datetime.replace(tzinfo=ZoneInfo(tz), fold=1).astimezone(UTC)`.
 * Ambiguous times (DST fall-back) pick the later instant; non-existent times
 * (DST gap) use the post-transition offset. Microseconds are preserved.
 */
export function zonedTimeToUtc(parts: DateTimeParts, timeZone = 'UTC'): DateTimeParts {
  if (timeZone === 'UTC' || timeZone === 'Etc/UTC') return { ...parts };
  const wallMs = wallTimeAsMs(parts);
  const offsetAt = (instantMs: number): number =>
    wallTimeAsMs(partsInTimeZone(new Date(instantMs), timeZone)) - instantMs;
  const beforeOffset = offsetAt(wallMs - 12 * 3_600_000);
  const afterOffset = offsetAt(wallMs + 12 * 3_600_000);
  const candidates = [wallMs - beforeOffset, wallMs - afterOffset];
  const valid = candidates.filter((candidate) =>
    sameWallTime(partsInTimeZone(new Date(candidate), timeZone), parts),
  );
  const chosen = valid.length ? Math.max(...valid) : wallMs - afterOffset;
  const instant = new Date(chosen);
  return {
    year: instant.getUTCFullYear(),
    month: instant.getUTCMonth() + 1,
    day: instant.getUTCDate(),
    hour: instant.getUTCHours(),
    minute: instant.getUTCMinutes(),
    second: instant.getUTCSeconds(),
    microsecond: parts.microsecond,
  };
}
