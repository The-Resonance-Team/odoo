// Opening-hours decision for event sponsors.
// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py
// (pinned 67611077d3ee)
//   _compute_is_in_opening_hours :125-152
// and odoo-old/odoo/tools/date_utils.py
//   float_to_time :77-90
// The repo convention: Odoo naive datetimes are Date instants whose UTC
// fields carry the wall clock, and timezones resolve through Intl.

export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

/** `float_to_time` (odoo/tools/date_utils.py:77-90): an hour float as a time. */
export function floatToTime(hours: number): TimeOfDay {
  const fractional = hours - Math.trunc(hours);
  let hour = Math.trunc(hours);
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

interface WallClock {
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
function wallClock(instant: Date, timeZone: string): WallClock {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
    millisecond: instant.getUTCMilliseconds(),
  };
}

function wallToUtcMillis(wall: WallClock): number {
  const date = new Date(
    Date.UTC(2000, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second, wall.millisecond),
  );
  date.setUTCFullYear(wall.year);
  return date.getTime();
}

/** `wall - UTC` in milliseconds at `instant`, i.e. the zone's UTC offset. */
function offsetAt(instant: Date, timeZone: string): number {
  const seconds = Math.floor(instant.getTime() / 1000) * 1000;
  return wallToUtcMillis(wallClock(new Date(seconds), timeZone)) - seconds;
}

/**
 * The instant at which `timeZone` reads `wall`:
 * `datetime(..., tzinfo=ZoneInfo(tz)).astimezone(UTC)`. Ambiguous fall-back
 * readings keep the first occurrence and spring-forward gaps use the offset
 * before the gap, both like zoneinfo's fold=0.
 */
function wallToInstant(wall: WallClock, timeZone: string): Date {
  const asUtc = wallToUtcMillis(wall);
  const offsets = new Set<number>();
  for (const probe of [asUtc, asUtc - 86_400_000, asUtc + 86_400_000]) {
    offsets.add(offsetAt(new Date(probe), timeZone));
  }
  const valid: number[] = [];
  for (const offset of offsets) {
    const candidate = asUtc - offset;
    if (wallToUtcMillis(wallClock(new Date(candidate), timeZone)) === asUtc) valid.push(candidate);
  }
  if (valid.length > 0) return new Date(Math.min(...valid));
  return new Date(asUtc - Math.min(...offsets));
}

function nextDay(wall: WallClock): WallClock {
  const date = new Date(Date.UTC(wall.year, wall.month - 1, wall.day + 1));
  return {
    ...wall,
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export interface OpeningHoursInput {
  /** `event_id.is_ongoing`, the event's own compute. */
  readonly isOngoing: boolean;
  /** Odoo's `hour_from` Float; `False` is `null`. */
  readonly hourFrom: number | null;
  /** Odoo's `hour_to` Float; `False` is `null`. */
  readonly hourTo: number | null;
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  /** `event_id.date_tz`, an IANA name. */
  readonly dateTz: string;
  readonly now: Date;
}

/**
 * `_compute_is_in_opening_hours`: the sponsor is open when the event is
 * ongoing and now falls in the intersection of the event dates and today's
 * opening window, read in the event timezone. `hour_to == 0` closes at
 * midnight the next day.
 */
export function computeIsInOpeningHours(input: OpeningHoursInput): boolean {
  if (!input.isOngoing) return false;
  if (input.hourFrom === null || input.hourTo === null) return true;

  const timeZone = input.dateTz;
  const nowWall = wallClock(input.now, timeZone);
  const openingFrom = wallToInstant({ ...nowWall, ...floatToTime(input.hourFrom) }, timeZone);
  let openingTo = wallToInstant({ ...nowWall, ...floatToTime(input.hourTo) }, timeZone);
  if (input.hourTo === 0) {
    openingTo = wallToInstant({ ...nextDay(nowWall), ...floatToTime(0) }, timeZone);
  }

  const from = Math.max(input.dateBegin.getTime(), openingFrom.getTime());
  const to = Math.min(input.dateEnd.getTime(), openingTo.getTime());
  const now = input.now.getTime();
  return from <= now && now < to;
}
