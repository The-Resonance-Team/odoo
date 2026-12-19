// Plain date/datetime value shapes shared by the import helpers.

/** A plain date object, as the spreadsheet readers can produce. */
export interface DateParts {
  year: number;
  month: number;
  day: number;
}

/** Broken-down datetime, naive. Microseconds are kept as an integer. */
export interface DateTimeParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
  microsecond: number;
}

export const DATE_FORMAT = '%Y-%m-%d';
export const DATETIME_FORMAT = '%Y-%m-%d %H:%M:%S';

export const MONTHS_ABBR = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
export const MONTHS_FULL = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
export const WEEKDAYS_ABBR = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const WEEKDAYS_FULL = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function daysInMonth(year: number, month: number): number {
  return month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];
}

export function isDateParts(value: unknown): value is DateParts {
  return (
    typeof value === 'object' &&
    value !== null &&
    'year' in value &&
    'month' in value &&
    'day' in value
  );
}

export function isDateTimeParts(value: unknown): value is DateTimeParts {
  return isDateParts(value) && 'hour' in value;
}
