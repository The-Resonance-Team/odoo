// Calendar-date helpers shared by the account.move ports.
// Dates are 'YYYY-MM-DD' strings naming a real calendar day, the pkg-tax
// convention; Odoo fields.Date values are dates without a time or timezone.
// Source: odoo-old/odoo/tools/date_utils.py and odoo-old/addons/account/models/company.py.

/** A calendar day in ISO form, 'YYYY-MM-DD'. */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return { year, month, day };
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function toUtc(value: CalendarDate): Date {
  const { year, month, day } = parseCalendarDate(value);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date;
}

function fromUtc(value: Date): CalendarDate {
  return makeCalendarDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

/** Python date comparison, which is the lexicographic order of ISO dates. */
export function compareCalendarDates(left: CalendarDate, right: CalendarDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Whole days from `left` to `right` (right - left); negative when right is earlier. */
export function daysBetween(left: CalendarDate, right: CalendarDate): number {
  return Math.round((toUtc(right).getTime() - toUtc(left).getTime()) / 86_400_000);
}

export function minCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) <= 0 ? left : right;
}

export function maxCalendarDate(left: CalendarDate, right: CalendarDate): CalendarDate {
  return compareCalendarDates(left, right) >= 0 ? left : right;
}

/** date + relativedelta(days=n). */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = toUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/** date + relativedelta(years=n); February 29 clamps to February 28 like dateutil. */
export function addYears(value: CalendarDate, years: number): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const targetYear = year + years;
  return makeCalendarDate(targetYear, month, Math.min(day, daysInMonth(targetYear, month)));
}

/** date_utils.get_month: first and last day of the month. Source: date_utils.py:230-233. */
export function monthRange(value: CalendarDate): readonly [CalendarDate, CalendarDate] {
  const { year, month } = parseCalendarDate(value);
  return [
    makeCalendarDate(year, month, 1),
    makeCalendarDate(year, month, daysInMonth(year, month)),
  ];
}

/** date_utils.end_of(value, 'year'): December 31 of the year. Source: date_utils.py:339-355. */
export function yearEnd(value: CalendarDate): CalendarDate {
  const { year } = parseCalendarDate(value);
  return makeCalendarDate(year, 12, 31);
}

/**
 * date_utils.get_fiscal_year. Source: date_utils.py:251-281.
 * A company's fiscal year ends on (fiscalYearEndDay, fiscalYearEndMonth).
 */
export function getFiscalYear(
  value: CalendarDate,
  fiscalYearEndDay: number,
  fiscalYearEndMonth: number,
): { readonly dateFrom: CalendarDate; readonly dateTo: CalendarDate } {
  const fixDay = (year: number, month: number, day: number): number => {
    const maxDay = daysInMonth(year, month);
    if (month === 2 && (day === 28 || day === maxDay)) {
      return maxDay;
    }
    return Math.min(day, maxDay);
  };
  const { year } = parseCalendarDate(value);
  const dateTo = makeCalendarDate(
    year,
    fiscalYearEndMonth,
    fixDay(year, fiscalYearEndMonth, fiscalYearEndDay),
  );
  if (compareCalendarDates(value, dateTo) <= 0) {
    const previous = parseCalendarDate(addYears(dateTo, -1));
    const dateFrom = makeCalendarDate(
      previous.year,
      previous.month,
      fixDay(previous.year, previous.month, previous.day),
    );
    return { dateFrom: addDays(dateFrom, 1), dateTo };
  }
  const next = parseCalendarDate(addYears(dateTo, 1));
  return {
    dateFrom: addDays(dateTo, 1),
    dateTo: makeCalendarDate(next.year, next.month, fixDay(next.year, next.month, next.day)),
  };
}
