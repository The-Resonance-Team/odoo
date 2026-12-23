// Pure port of the date formatting in Odoo 20 l10n_mt_pos.
// Source: odoo-old/addons/l10n_mt_pos/wizards/compliance_letter.py:24-29.
// Odoo formats through Babel in the current user language; this port fixes
// English month names and documents the locale boundary in
// docs/diff/l10n-mt-pos.md.

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** A calendar date: month is 1-12 and day is the day of that month. */
export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  return month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];
}

/**
 * The day suffix of `_get_formatted_date` (:28): 'th' for 11-13, otherwise the
 * last digit decides (1 'st', 2 'nd', 3 'rd', everything else 'th').
 */
export function dayOrdinalSuffix(day: number): string {
  if (day >= 11 && day <= 13) {
    return 'th';
  }
  switch (day % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

/**
 * `_get_formatted_date` (:24-29): Babel's `MMMM d'th', Y` for English, e.g.
 * {2026, 12, 23} -> "December 23rd, 2026".
 *
 * `fields.Date.context_today` (:26) is the caller's date, and the month name
 * is the current language's in Odoo; only the English locale is ported.
 * Invalid calendar dates throw, like `datetime.strptime` does in Odoo.
 */
export function formatComplianceLetterDate(date: CalendarDate): string {
  const monthName = MONTH_NAMES[date.month - 1];
  if (
    monthName === undefined ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.year) ||
    date.year < 1 ||
    date.year > 9999 ||
    !Number.isInteger(date.day) ||
    date.day < 1 ||
    date.day > daysInMonth(date.year, date.month)
  ) {
    throw new RangeError(`invalid calendar date ${JSON.stringify(date)}`);
  }
  return `${monthName} ${date.day}${dayOrdinalSuffix(date.day)}, ${date.year}`;
}
