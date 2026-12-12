// Naive-UTC datetime arithmetic shared by the event ports.
// Source: dateutil.relativedelta as used by
// odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _INTERVALS :16-22
// and odoo-old/odoo/tools/date_utils.py
//   float_to_time :77-90
// The repo convention: Odoo naive datetimes are Date values whose UTC fields
// carry the wall clock, and timezones resolve through Intl.

export type IntervalUnit = 'hours' | 'days' | 'weeks' | 'months' | 'now';

/** A naive datetime from its fields; the month is 1-based like Python's. */
export function naiveDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): Date {
  return utcDate(year, month - 1, day, hour, minute, second, millisecond);
}

function utcDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): Date {
  const date = new Date(Date.UTC(2000, month, day, hour, minute, second, millisecond));
  date.setUTCFullYear(year);
  return date;
}

/** Days of a 1-based month. */
function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/** `datetime.replace(microsecond=0)`: whole seconds, before an interval is added. */
export function truncateMicroseconds(value: Date): Date {
  return new Date(Math.floor(value.getTime() / 1000) * 1000);
}

/**
 * relativedelta(months=n): the month count is normalized into years and the
 * day is clamped to the target month length (2024-01-31 plus one month is
 * 2024-02-29), keeping the time.
 */
export function addMonths(value: Date, months: number): Date {
  const total = value.getUTCFullYear() * 12 + value.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(value.getUTCDate(), daysInMonth(year, month + 1));
  return utcDate(
    year,
    month,
    day,
    value.getUTCHours(),
    value.getUTCMinutes(),
    value.getUTCSeconds(),
    value.getUTCMilliseconds(),
  );
}

/**
 * `_INTERVALS[unit](count)` (event_mail.py:16-22): relativedelta on a naive
 * datetime. hours/days/weeks are exact spans; months clamp the day; now is a
 * no-op whatever the count.
 */
export function addInterval(value: Date, unit: IntervalUnit, count: number): Date {
  switch (unit) {
    case 'now':
      return value;
    case 'hours':
      return new Date(value.getTime() + count * 3_600_000);
    case 'days':
      return new Date(value.getTime() + count * 86_400_000);
    case 'weeks':
      return new Date(value.getTime() + count * 7 * 86_400_000);
    case 'months':
      return addMonths(value, count);
  }
}

export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

/** `float_to_time` (odoo/tools/date_utils.py:77-90): an hour float as a time of day. */
export function floatToTime(hours: number): TimeOfDay {
  const integral = Math.trunc(hours);
  const fractional = hours - integral;
  let hour = integral;
  let minute = Math.round(60 * fractional);
  if (minute === 60) {
    hour += 1;
    minute = 0;
  }
  if (hour === 24 && minute === 0) {
    return { hour: 23, minute: 59, second: 59, millisecond: 999 };
  }
  return { hour, minute, second: 0, millisecond: 0 };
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

/**
 * `fields.Datetime.context_timestamp(record, value)`: the wall clock of the
 * naive UTC instant in the record's timezone, as a naive-UTC Date.
 */
export function contextTimestamp(naiveUtc: Date, timeZone: string): Date {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(naiveUtc)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return utcDate(
    parts.year ?? 0,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );
}

function offsetAt(instantMs: number, timeZone: string): number {
  const instant = new Date(instantMs);
  return contextTimestamp(instant, timeZone).getTime() - instantMs;
}

/**
 * The instant at which `timeZone` reads the wall clock carried by `wall`:
 * `wall.replace(tzinfo=ZoneInfo(tz)).astimezone(UTC)`. For an ambiguous
 * (DST fall-back) reading it keeps the first occurrence like zoneinfo's
 * fold=0; for a non-existent (spring-forward) one it uses the offset in
 * effect before the gap, also like fold=0.
 */
export function wallToUtc(wall: Date, timeZone: string): Date {
  const asUtc = Date.UTC(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
  );
  const offsets = new Set<number>();
  for (const probe of [asUtc, asUtc - 86_400_000, asUtc + 86_400_000]) {
    offsets.add(offsetAt(probe, timeZone));
  }
  const valid: number[] = [];
  for (const offset of offsets) {
    const candidate = asUtc - offset;
    if (contextTimestamp(new Date(candidate), timeZone).getTime() === asUtc) {
      valid.push(candidate);
    }
  }
  if (valid.length > 0) {
    return new Date(Math.min(...valid));
  }
  return new Date(asUtc - Math.min(...offsets));
}

/** `fields.Datetime.to_string`: 'YYYY-MM-DD HH:MM:SS' in UTC, as Python's str(datetime). */
export function formatNaiveDatetime(value: Date): string {
  const iso = value.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}
