// Calendar-date formatting for the DIN 5008 repair information block.
//
// Source: odoo-old/addons/l10n_din5008_repair/report/
// din5008_repair_templates.xml:19 (Odoo 20), the QWeb date widget with
// `format: 'dd.MM.yyyy'`. Odoo stores the field as a date and the widget
// converts it to the user timezone; that conversion is ORM context, so the
// caller supplies the calendar day.

/** A calendar day in ISO form, 'YYYY-MM-DD' (the pkg-tax convention). */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Leap-year-aware length of a month. */
function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/** The parts of a validated ISO calendar day. */
export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Parse and validate an ISO calendar day; throws on a malformed or impossible date. */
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

const pad = (value: number): string => String(value).padStart(2, '0');

/** The QWeb `dd.MM.yyyy` date format. */
export function formatDdMmYyyy(value: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(value);
  return `${pad(day)}.${pad(month)}.${year}`;
}
