// Naive-UTC datetime helpers shared by the survey ports.
// Source: odoo-old/odoo/fields.py (pinned 67611077d3ee) for the naive
// datetime conventions, and dateutil.relativedelta for the exact spans used by
// survey_user_input.py.
// The repo convention: Odoo naive datetimes are Date values whose UTC fields
// carry the wall clock, and timezones resolve through Intl.

/** relativedelta(minutes=n): an exact span, as survey time limits use it. */
export function addMinutes(value: Date, minutes: number): Date {
  return new Date(value.getTime() + minutes * 60_000);
}

/** relativedelta(seconds=n): an exact span, as question time limits use it. */
export function addSeconds(value: Date, seconds: number): Date {
  return new Date(value.getTime() + seconds * 1000);
}

/** fields.Datetime.to_string: 'YYYY-MM-DD HH:MM:SS' in UTC. */
export function formatNaiveDatetime(value: Date): string {
  const iso = value.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}

/** fields.Date.to_string for a calendar date carried in a Date. */
export function formatCalendarDate(value: Date): string {
  return value.toISOString().slice(0, 10);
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
 * fields.Datetime.context_timestamp(record, value): the wall clock of the
 * naive UTC instant in the record's timezone, as a naive-UTC Date.
 */
export function contextTimestamp(naiveUtc: Date, timeZone: string): Date {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(naiveUtc)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const date = new Date(
    Date.UTC(
      parts.year ?? 0,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      parts.hour ?? 0,
      parts.minute ?? 0,
      parts.second ?? 0,
    ),
  );
  return date;
}
