// Naive datetimes and timezone conversion for the time rule engine.
// Odoo's pipeline works on naive datetimes (no timezone): a JS Date whose UTC
// fields hold the wall clock reproduces that, so duration arithmetic is plain
// millisecond arithmetic. Timezones appear only at the employee boundary.
// Source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:94-106 (pinned
// 67611077d3ee) for _to_utc/_from_utc/_utc_seconds, and
// odoo-old/odoo/tools/date_utils.py:77-90 for float_to_time.

export const MS_PER_SECOND = 1000;
export const MS_PER_HOUR = 3_600_000;

/** A naive datetime: the UTC fields of the Date hold the wall clock. */
export function naiveDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond));
}

export function startOfDay(value: Date): Date {
  return naiveDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

/** Odoo's datetime.max.time() at our millisecond resolution. */
export function endOfDay(value: Date): Date {
  return naiveDate(
    value.getUTCFullYear(),
    value.getUTCMonth() + 1,
    value.getUTCDate(),
    23,
    59,
    59,
    999,
  );
}

export function addDays(value: Date, days: number): Date {
  const result = new Date(value.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function addHours(value: Date, hours: number): Date {
  return new Date(value.getTime() + hours * MS_PER_HOUR);
}

export function addMilliseconds(value: Date, milliseconds: number): Date {
  return new Date(value.getTime() + milliseconds);
}

/** YYYY-MM-DD of a naive date. */
export function dateKey(value: Date): string {
  return `${String(value.getUTCFullYear()).padStart(4, '0')}-${String(
    value.getUTCMonth() + 1,
  ).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
}

/** Python date.weekday(): Monday is 0, Sunday is 6. */
export function pythonWeekday(value: Date): number {
  return (value.getUTCDay() + 6) % 7;
}

export function secondsBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / MS_PER_SECOND;
}

export function hoursBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / MS_PER_HOUR;
}

export interface TimeOfDay {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

export function timeOfDay(value: Date): TimeOfDay {
  return {
    hour: value.getUTCHours(),
    minute: value.getUTCMinutes(),
    second: value.getUTCSeconds(),
    millisecond: value.getUTCMilliseconds(),
  };
}

export function combineDayAndTime(day: Date, time: TimeOfDay): Date {
  return naiveDate(
    day.getUTCFullYear(),
    day.getUTCMonth() + 1,
    day.getUTCDate(),
    time.hour,
    time.minute,
    time.second,
    time.millisecond,
  );
}

export function isStartOfDay(value: Date): boolean {
  const time = timeOfDay(value);
  return time.hour === 0 && time.minute === 0 && time.second === 0 && time.millisecond === 0;
}

export function isEndOfDay(value: Date): boolean {
  const time = timeOfDay(value);
  return time.hour === 23 && time.minute === 59 && time.second === 59 && time.millisecond === 999;
}

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Offset of `timeZone` at `instant`, in milliseconds, positive east of UTC. */
export function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        hour = Number(part.value) % 24;
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return wallAsUtc - Math.floor(instant.getTime() / MS_PER_SECOND) * MS_PER_SECOND;
}

/**
 * Odoo's _from_utc: the naive local datetime of a naive UTC datetime.
 * `instant` is a Date whose UTC fields are the naive UTC datetime.
 */
export function toLocal(instant: Date, timeZone: string): Date {
  return new Date(instant.getTime() + timeZoneOffsetMs(instant, timeZone));
}

/**
 * Odoo's _to_utc: the naive UTC datetime of a naive local datetime.
 * `wallClock` is a Date whose UTC fields are the naive local datetime.
 */
export function toUtc(wallClock: Date, timeZone: string): Date {
  const firstGuess = new Date(wallClock.getTime() - timeZoneOffsetMs(wallClock, timeZone));
  const offset = timeZoneOffsetMs(firstGuess, timeZone);
  return new Date(wallClock.getTime() - offset);
}

/** Odoo's _utc_seconds: DST-safe duration between two naive local datetimes. */
export function utcSecondsBetween(start: Date, end: Date, timeZone: string): number {
  return secondsBetween(toUtc(start, timeZone), toUtc(end, timeZone));
}

/**
 * odoo/tools/date_utils.py float_to_time (77-90): a float number of hours as
 * a time of day, with the minute carry-over and the 24h edge case.
 */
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
    // Python returns datetime.time.max for 24h.
    return { hour: 23, minute: 59, second: 59, millisecond: 999 };
  }
  return { hour, minute, second: 0, millisecond: 0 };
}
