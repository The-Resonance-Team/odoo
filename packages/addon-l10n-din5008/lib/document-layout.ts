// Pure port of the l10n_din5008 overrides of base.document.layout defaults.
//
// Source: odoo-old/addons/l10n_din5008/models/base_document_layout.py:11-41
// (Odoo 20), overriding odoo-old/addons/web/models/base_document_layout.py:
// 26-30, with nl2br_enclose from
// odoo-old/odoo/addons/base/models/ir_qweb_fields.py:22-36.
// The wizard record, its related fields and the ORM defaults stay in the
// caller: these functions return the default value Odoo computes.

import {
  daysInMonth,
  makeCalendarDate,
  parseCalendarDate,
  type CalendarDate,
} from './calendar-date';

/** The company char fields the footer defaults read. */
export interface CompanyFooterValues {
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly website?: string | null;
  readonly vat?: string | null;
}

// MarkupSafe escape: the five HTML-escaped characters, & first.
function escapeMarkup(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}

// Odoo's `isinstance(field, str) and len(field) > 0`: unset fields are False or
// null, an empty string is dropped, a whitespace-only string is kept.
function nonEmptyStrings(values: readonly (string | null | undefined)[]): string[] {
  return values.filter((value): value is string => typeof value === 'string' && value.length > 0);
}

/**
 * `_default_report_footer` (base_document_layout.py:11-19) over the web
 * default (web/models/base_document_layout.py:26-30). The DIN 5008 layout
 * omits the VAT, which the layout prints elsewhere, and joins with `<br>`
 * instead of a space. MarkupSafe escapes each joined value.
 */
export function defaultReportFooter(
  company: CompanyFooterValues,
  isDin5008Layout: boolean,
): string {
  const fields = isDin5008Layout
    ? [company.phone, company.email, company.website]
    : [company.phone, company.email, company.website, company.vat];
  return nonEmptyStrings(fields)
    .map(escapeMarkup)
    .join(isDin5008Layout ? '<br>' : ' ');
}

/**
 * `_default_company_details` (base_document_layout.py:21-28) over the web
 * default `nl2br_enclose(partner.contact_address, 'div')`
 * (web/models/base_document_layout.py:28-30; ir_qweb_fields.py:22-36). The DIN
 * 5008 layout collapses runs of blank `<br>` lines into one to keep the strict
 * address format. `contactAddress` is the already formatted partner address
 * (addon-base displayAddress); no ORM lookup runs here.
 */
export function defaultCompanyDetails(
  contactAddress: string | null | undefined,
  isDin5008Layout: boolean,
): string {
  const escaped = escapeMarkup(contactAddress ?? '');
  const enclosed = `<div>${escaped.replace(/\n/g, '<br>\n')}</div>`;
  return isDin5008Layout ? enclosed.replace(/(( )*<br>( )*\n)+/g, '<br>\n') : enclosed;
}

// date + relativedelta(day=7): the absolute day is set and clamped to the
// month's length, the dateutil relativedelta semantics.
function withDayOfMonth(value: CalendarDate, day: number): CalendarDate {
  const { year, month } = parseCalendarDate(value);
  return makeCalendarDate(year, month, Math.min(day, daysInMonth(year, month)));
}

export interface DocumentInformationDates {
  /** `l10n_din5008_invoice_date`: context_today (base_document_layout.py:39). */
  readonly invoiceDate: CalendarDate;
  /** `l10n_din5008_due_date`: today + relativedelta(day=7) (:40). */
  readonly dueDate: CalendarDate;
  /** `l10n_din5008_delivery_date`: today + relativedelta(day=7) (:41). */
  readonly deliveryDate: CalendarDate;
}

/**
 * The three preview defaults (base_document_layout.py:39-41). `today` is
 * fields.Date.context_today, which depends on the user timezone and is the
 * caller's input here. relativedelta(day=7) sets the day of the month to 7 (it
 * does not add seven days): on 2026-12-22 the due date is 2026-12-07.
 */
export function documentInformationDates(today: CalendarDate): DocumentInformationDates {
  return {
    invoiceDate: today,
    dueDate: withDayOfMonth(today, 7),
    deliveryDate: withDayOfMonth(today, 7),
  };
}
