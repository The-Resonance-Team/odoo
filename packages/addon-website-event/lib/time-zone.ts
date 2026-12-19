// Wall-clock helpers for the website event date, search and iCal values.
// Source: Python zoneinfo and Odoo datetime helpers as used by
// odoo-old/addons/website_event/models/event_event.py (pinned 67611077d3ee)
//   _get_event_resource_urls :491-515  (astimezone(ZoneInfo(date_tz)))
//   _search_build_dates      :544-579  (fields.Datetime.today() in env.tz)
// The repo convention: a naive Odoo datetime is a Date whose UTC fields carry
// the wall clock, and timezones resolve through Intl.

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
 * The wall clock of the instant in the timezone, as a naive Date: the
 * counterpart of `fields.Datetime.context_timestamp`.
 */
export function wallClockInTimeZone(instant: Date, timeZone: string): Date {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const wall = new Date(
    Date.UTC(
      parts.year ?? 0,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      parts.hour ?? 0,
      parts.minute ?? 0,
      parts.second ?? 0,
    ),
  );
  wall.setUTCFullYear(parts.year ?? 0);
  return wall;
}

function offsetAt(instantMs: number, timeZone: string): number {
  return wallClockInTimeZone(new Date(instantMs), timeZone).getTime() - instantMs;
}

/**
 * The instant at which the timezone reads the wall clock carried by the naive
 * Date: `wall.replace(tzinfo=ZoneInfo(tz)).astimezone(UTC)`. Ambiguous and
 * non-existent wall times follow zoneinfo's fold=0.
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
    if (wallClockInTimeZone(new Date(candidate), timeZone).getTime() === asUtc) {
      valid.push(candidate);
    }
  }
  if (valid.length > 0) {
    return new Date(Math.min(...valid));
  }
  return new Date(asUtc - Math.min(...offsets));
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/**
 * `relativedelta(months=n)` on a naive datetime: the month count is
 * normalised into years and the day is clamped to the target month length
 * (2024-01-31 plus one month is 2024-02-29), keeping the time.
 */
export function addMonths(value: Date, months: number): Date {
  const total = value.getUTCFullYear() * 12 + value.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(value.getUTCDate(), daysInMonth(year, month + 1));
  const result = new Date(
    Date.UTC(
      year,
      month,
      day,
      value.getUTCHours(),
      value.getUTCMinutes(),
      value.getUTCSeconds(),
      value.getUTCMilliseconds(),
    ),
  );
  result.setUTCFullYear(year);
  return result;
}

/** `fields.Datetime.to_string`: 'YYYY-MM-DD HH:MM:SS' in UTC. */
export function formatNaiveDatetime(value: Date): string {
  const iso = value.toISOString();
  return iso.slice(0, 10) + ' ' + iso.slice(11, 19);
}

/** The UTC calendar day of a naive datetime, as a repo calendar date. */
export function utcCalendarDate(value: Date): string {
  const iso = value.toISOString();
  return iso.slice(0, 10);
}
