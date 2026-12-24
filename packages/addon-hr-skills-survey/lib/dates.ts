// Calendar-date helpers for the hr_skills_survey ports. Odoo fields.Date
// values are days without a time or timezone, written 'YYYY-MM-DD'.
// Source: dateutil.relativedelta, the month arithmetic Odoo applies with
// `relativedelta(months=n)`.

import type { CalendarDate } from '@odoo/addon-hr';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  ) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return parts;
}

/**
 * date + relativedelta(months=n), like dateutil: shift the month, then clamp
 * the day to the target month's last day (2024-03-31 + 1 month is 2024-04-30,
 * 2024-01-31 - 1 month is 2023-12-31). Out-of-range years throw a RangeError,
 * like Python's OverflowError past date.min or date.max.
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const shifted = month - 1 + months;
  const targetYear = year + Math.floor(shifted / 12);
  const targetMonth = (((shifted % 12) + 12) % 12) + 1;
  if (targetYear < 1 || targetYear > 9999) {
    throw new RangeError(
      `date ${value} ${months >= 0 ? '+' : '-'} ${Math.abs(months)} months is out of range`,
    );
  }
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  const pad = (part: number, size = 2) => String(part).padStart(size, '0');
  return `${pad(targetYear, 4)}-${pad(targetMonth)}-${pad(targetDay)}`;
}
