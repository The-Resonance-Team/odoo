// Calendar-date arithmetic shared by the hr.holidays ports.
// Dates are ISO 'YYYY-MM-DD' strings (the repo convention for Odoo
// fields.Date values); the day-level helpers come from addon-resource.
// Source: dateutil.relativedelta (relative months clamp the day to the target
// month length, absolute day/month values replace and clamp) and
// odoo-old/odoo/tools/date_utils.py:284-294 (get_timedelta).

import {
  addCalendarDays,
  type CalendarDate,
  calendarDaysBetween,
  compareCalendarDates,
  weekdayOf,
} from '@odoo/addon-resource';

export { addCalendarDays, type CalendarDate, calendarDaysBetween, compareCalendarDates, weekdayOf };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parse(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function format(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** The earlier of two dates, as Python's min(). */
export function minCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) <= 0 ? left : right;
}

/** The later of two dates, as Python's max(). */
export function maxCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) >= 0 ? left : right;
}

/** calendar.monthrange(year, month)[1]: the number of days of the month. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/**
 * date + relativedelta(months=n): the month count is normalized into years
 * and the day is clamped to the target month length, as dateutil does.
 */
export function addMonths(value: CalendarDate, months: number): CalendarDate {
  const { year, month, day } = parse(value);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (((total % 12) + 12) % 12) + 1;
  return format(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

/** date + relativedelta(years=n); dateutil normalizes years into months. */
export function addYears(value: CalendarDate, years: number): CalendarDate {
  return addMonths(value, years * 12);
}

/** date + relativedelta(day=n): replace the day, clamped to the month length. */
export function setDayOfMonth(value: CalendarDate, day: number): CalendarDate {
  const { year, month } = parse(value);
  return format(year, month, Math.min(day, daysInMonth(year, month)));
}

/** date + relativedelta(month=m, day=d): replace month and day, day clamped. */
export function setMonthDay(value: CalendarDate, month: number, day: number): CalendarDate {
  const { year } = parse(value);
  return format(year, month, Math.min(day, daysInMonth(year, month)));
}

/** date + relativedelta(year=y): replace the year, February 29 clamped. */
export function setYear(value: CalendarDate, year: number): CalendarDate {
  const { month, day } = parse(value);
  return format(year, month, Math.min(day, daysInMonth(year, month)));
}

/**
 * date + relativedelta(weekday=MO(n)) for n = 1: the first occurrence of the
 * weekday on or after the date (dateutil keeps the day when it already matches).
 */
export function nextWeekday(value: CalendarDate, weekday: number): CalendarDate {
  const current = Number(weekdayOf(value));
  return addCalendarDays(value, (weekday - current + 7) % 7);
}
