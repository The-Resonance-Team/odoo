// Calendar-date formatting for the DIN 5008 sale information block.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:15,19,29,33
// (Odoo 20), the QWeb date widget with `format: 'dd.MM.yyyy'`. Odoo stores
// date_order and commitment_date as datetimes and the widget converts them to
// the user timezone before formatting; validity_date is a date. That
// conversion is ORM context, so the caller supplies the calendar day.

/** A calendar day in ISO form, 'YYYY-MM-DD' (the pkg-tax convention). */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The parts of a validated ISO calendar day. */
export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

// Leap-year-aware length of a month.
function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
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

/**
 * The QWeb date format `dd.MM.yyyy`: 2026-12-22 renders as 22.12.2026
 * (din5008_sale_templates.xml:15,19,29,33). Day and month are two digits; the
 * year keeps its digits.
 */
export function formatDdMmYyyy(value: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(value);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}
