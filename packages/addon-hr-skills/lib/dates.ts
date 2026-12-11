// Calendar-date helpers for the hr_skills ports. Odoo fields.Date values are
// days without a time or timezone, written 'YYYY-MM-DD'; their Python order is
// the lexicographic order of that form.
// addon-hr keeps its date helpers private and exports only the CalendarDate
// type, so this package carries its own small copy.

import type { CalendarDate } from '@odoo/addon-hr';

/** Python date.min, the lower sentinel of an open period bound. */
export const DATE_MIN: CalendarDate = '0001-01-01';

/** Python date.max, the upper sentinel of an open period bound. */
export const DATE_MAX: CalendarDate = '9999-12-31';

export function compareCalendarDates(left: CalendarDate, right: CalendarDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function minCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) <= 0 ? left : right;
}

export function maxCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) >= 0 ? left : right;
}

/**
 * date + relativedelta(days=n). Out-of-range results throw a RangeError, like
 * Python's OverflowError past date.min or date.max.
 */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCDate(date.getUTCDate() + days);
  const resultYear = date.getUTCFullYear();
  if (resultYear < 1 || resultYear > 9999) {
    throw new RangeError(
      `date ${value} ${days >= 0 ? '+' : '-'} ${Math.abs(days)} days is out of range`,
    );
  }
  const resultMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
  const resultDay = String(date.getUTCDate()).padStart(2, '0');
  return `${String(resultYear).padStart(4, '0')}-${resultMonth}-${resultDay}`;
}
