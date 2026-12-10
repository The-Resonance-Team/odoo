// Wall-clock conversions shared by the auto check-out ports.
// Source: Python's zoneinfo semantics used by
// odoo-old/addons/hr_attendance/models/hr_attendance.py (pinned 67611077d3ee):
//   check_in_tz                        :534-536
//   _cron_auto_check_out_specific_time :655-679
// Datetimes are naive values carried as Date (the repo convention): the UTC
// fields of a naive datetime are its wall clock. Wall-clock reads go through
// Intl, so no timezone database is bundled; the employee timezone is the
// caller's.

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
 * The wall clock `instant` reads as in `timeZone`, as a naive datetime. The
 * sub-second part is carried over, like `astimezone` keeps the microsecond.
 */
export function wallClockAt(instant: Date, timeZone: string): Date {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }
  const wall = new Date(0);
  wall.setUTCFullYear(values.year ?? 0, (values.month ?? 0) - 1, values.day ?? 0);
  wall.setUTCHours(
    values.hour ?? 0,
    values.minute ?? 0,
    values.second ?? 0,
    instant.getUTCMilliseconds(),
  );
  return wall;
}

function withoutMilliseconds(value: Date): number {
  return Math.floor(value.getTime() / 1000) * 1000;
}

/**
 * Offset of `timeZone` at `instant`, in milliseconds, positive east of UTC.
 * The instant is truncated to the second: an offset is a whole number of
 * minutes and the wall clock Intl reports has no milliseconds.
 */
export function timeZoneOffset(instant: Date, timeZone: string): number {
  return withoutMilliseconds(wallClockAt(instant, timeZone)) - withoutMilliseconds(instant);
}

/**
 * The instant at which `timeZone` reads `wall`: Python's
 * `wall.replace(tzinfo=timeZone).astimezone(UTC)`.
 *
 * The offset is looked up twice, from the wall clock read as UTC and then
 * from the candidate instant, so ordinary days are exact. Inside a DST fold
 * or gap the result picks one of the two possible instants; Python's
 * `fold=0` choice is not reproduced there.
 */
export function wallClockToUtc(wall: Date, timeZone: string): Date {
  const asUtc = wall.getTime();
  const firstOffset = timeZoneOffset(new Date(asUtc), timeZone);
  const candidate = asUtc - firstOffset;
  const secondOffset = timeZoneOffset(new Date(candidate), timeZone);
  return new Date(secondOffset === firstOffset ? candidate : asUtc - secondOffset);
}
