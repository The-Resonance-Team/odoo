// Calendar-day and UTC-offset helpers for datetimes read in a timezone.
// Source: odoo-old/addons/website_event_track/models/event_track.py:439-452
// (`fields.Datetime.context_timestamp`) and controllers/location_display.py
// :12-24. Odoo uses zoneinfo; the port reads the same wall clock through
// Intl, and datetimes are Date instants (naive Odoo values are UTC).

export interface CalendarDay {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface ZonedParts extends CalendarDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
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

/** The wall-clock fields `instant` reads as in `timeZone`. */
export function zonedParts(instant: Date, timeZone: string): ZonedParts {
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
  };
}

/** The calendar day `instant` reads as in `timeZone`. */
export function calendarDayInTimeZone(
  instant: Date,
  timeZone: string | null | undefined,
): CalendarDay {
  const { year, month, day } = zonedParts(instant, timeZone || 'UTC');
  return { year, month, day };
}

/** The offset of `timeZone` from UTC at `instant`, in milliseconds. */
export function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** A wall-clock time in `timeZone` as the UTC instant it names. */
export function zonedWallTimeToUtc(
  day: CalendarDay,
  time: { readonly hour: number; readonly minute: number; readonly second?: number },
  timeZone: string,
): Date {
  const second = time.second ?? 0;
  const guess = Date.UTC(day.year, day.month - 1, day.day, time.hour, time.minute, second);
  // Two passes settle the offset around a DST boundary.
  const firstOffset = timeZoneOffsetMs(new Date(guess), timeZone);
  const secondOffset = timeZoneOffsetMs(new Date(guess - firstOffset), timeZone);
  return new Date(guess - secondOffset);
}

/** The next calendar day (day+1, rolling months and years). */
export function nextDay(day: CalendarDay): CalendarDay {
  const date = new Date(Date.UTC(day.year, day.month - 1, day.day + 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Whole days from `from` to `to` (to - from), like a Python date subtraction. */
export function daysBetween(from: CalendarDay, to: CalendarDay): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / 86_400_000);
}
