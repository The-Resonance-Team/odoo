// Datetime helpers for the maintenance ports.
// Source: dateutil.relativedelta (the repeat arithmetic of
// `MaintenanceRequest.write`, maintenance.py:461) applied to Odoo Datetime
// values: naive UTC timestamps in the 'YYYY-MM-DD HH:MM:SS' wire form.
// Calendar-day math comes from addon-resource (the repo's date convention).

import { addCalendarDays, type CalendarDate, formatCalendarDate } from '@odoo/addon-resource';

/** A naive UTC datetime, 'YYYY-MM-DD HH:MM:SS'. */
export type OdooDateTime = string;

/** The `repeat_unit` selection (`maintenance.py:313-318`). */
export type RepeatUnit = 'day' | 'week' | 'month' | 'year';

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

function formatOdooDateTime(value: Date): OdooDateTime {
  const day = formatCalendarDate(value);
  return `${day} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

/**
 * `datetime + relativedelta(hours=n)`; `_compute_schedule_end` uses one hour
 * and `planRecurringCopy` a request duration, which can be fractional, so the
 * hours are added as milliseconds (a `setUTCHours` would truncate them).
 */
export function addHours(value: OdooDateTime, hours: number): OdooDateTime {
  const date = toUtc(value);
  date.setTime(date.getTime() + hours * 3_600_000);
  return formatOdooDateTime(date);
}

/** `.date()` of a datetime, as the MTBF/MTTR compute reads it. */
export function dateOf(value: OdooDateTime): CalendarDate {
  return formatCalendarDate(toUtc(value));
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/**
 * `date + relativedelta(months=n)`: dateutil normalizes the month count into
 * years and clamps the day to the target month length (2024-01-31 + 1 month is
 * 2024-02-29, not 2024-03-02).
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (((total % 12) + 12) % 12) + 1;
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return `${pad(targetYear, 4)}-${pad(targetMonth)}-${pad(targetDay)}`;
}

/**
 * `datetime + relativedelta(**{f"{repeat_unit}s": repeat_interval})`
 * (maintenance.py:461): days and weeks add calendar days, months and years
 * clamp the day like dateutil.
 */
export function addRepeatInterval(
  value: OdooDateTime,
  unit: RepeatUnit,
  interval: number,
): OdooDateTime {
  const time = value.slice(10);
  const day = dateOf(value);
  switch (unit) {
    case 'day':
      return `${addCalendarDays(day, interval)}${time}`;
    case 'week':
      return `${addCalendarDays(day, interval * 7)}${time}`;
    case 'month':
      return `${addMonths(day, interval)}${time}`;
    case 'year':
      return `${addMonths(day, interval * 12)}${time}`;
  }
}

/** Naive datetimes compare lexicographically in their fixed wire form. */
export function compareOdooDateTimes(left: OdooDateTime, right: OdooDateTime): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
