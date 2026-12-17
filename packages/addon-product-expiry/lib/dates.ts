// Odoo Datetime helpers for the product-expiry ports.
// Source: odoo/orm/fields_temporal.py (Datetime) and Python's datetime.
// Odoo Datetime values are naive UTC timestamps in the 'YYYY-MM-DD HH:MM:SS'
// wire form; date arithmetic is datetime.timedelta.

/** A naive UTC datetime, 'YYYY-MM-DD HH:MM:SS'. */
export type OdooDateTime = string;

const DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

interface DateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function parse(value: OdooDateTime): DateTimeParts {
  const match = DATETIME_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid datetime ${JSON.stringify(value)}; expected YYYY-MM-DD HH:MM:SS`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6]),
  };
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

function toUtc(value: OdooDateTime): Date {
  const parts = parse(value);
  const date = new Date(0);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, 0);
  return date;
}

function format(value: Date): OdooDateTime {
  const day = `${pad(value.getUTCFullYear(), 4)}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  return `${day} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

/** datetime + timedelta(seconds=n). */
export function addSeconds(value: OdooDateTime, seconds: number): OdooDateTime {
  const date = toUtc(value);
  date.setTime(date.getTime() + seconds * 1000);
  return format(date);
}

/** datetime + timedelta(days=n); a day is 86400 seconds. */
export function addDays(value: OdooDateTime, days: number): OdooDateTime {
  return addSeconds(value, days * 86_400);
}

/** (later - earlier) in whole seconds, the timedelta of a datetime subtraction. */
export function diffSeconds(earlier: OdooDateTime, later: OdooDateTime): number {
  return Math.round((toUtc(later).getTime() - toUtc(earlier).getTime()) / 1000);
}

/** Naive datetimes compare lexicographically in their fixed wire form. */
export function compareOdooDateTimes(left: OdooDateTime, right: OdooDateTime): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** `datetime.strftime('%y%m%d')`, the GS1 date form. */
export function formatGs1Date(value: OdooDateTime): string {
  const parts = parse(value);
  return `${pad(parts.year % 100)}${pad(parts.month)}${pad(parts.day)}`;
}
