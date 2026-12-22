import { SaError } from './errors';
import { formatRiyadhDateTime, instantFromWallTime, wallTimeInTimeZone } from './riyadh';
import type { ZatcaPhase1Applicability, ZatcaTotals } from './zatca';
import { isPhase1Applicable } from './zatca';

/**
 * account.move pure behavior of l10n_sa/models/account_move.py.
 *
 * A calendar date (Odoo fields.Date) is represented by a Date read in UTC:
 * only its UTC year, month and day are used. Datetimes are instants; Odoo
 * stores l10n_sa_confirmation_datetime as a naive UTC datetime.
 */

export type SaInvoiceType = 'tax' | 'simplified';

export type SaMoveType =
  | 'entry'
  | 'out_invoice'
  | 'out_refund'
  | 'in_invoice'
  | 'in_refund'
  | 'out_receipt'
  | 'in_receipt';

export interface SaTime {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

export interface InvoiceTypeInput {
  /** Odoo move.country_code = company_id.account_fiscal_country_id.code. */
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly state: string;
  readonly currentInvoiceType: SaInvoiceType | null;
  readonly commercialPartnerIsCompany: boolean;
}

/**
 * _compute_l10n_sa_invoice_type (account_move.py:24-30). Returns null where
 * Odoo stores False; an already-set value on a non-draft move is kept.
 */
export function computeInvoiceType(input: InvoiceTypeInput): SaInvoiceType | null {
  if (input.countryCode !== 'SA' || !input.isSaleDocument) return null;
  if (input.state === 'draft' || !input.currentInvoiceType) {
    return input.commercialPartnerIsCompany ? 'tax' : 'simplified';
  }
  return input.currentInvoiceType;
}

/** _get_name_invoice_report (account_move.py:32-37): null means super(). */
export function invoiceReportXmlid(companyCountryCode: string | null): string | null {
  return companyCountryCode === 'SA' ? 'l10n_sa.l10n_sa_report_invoice_document' : null;
}

/**
 * _l10n_gcc_get_invoice_title (account_move.py:39-47). Null means the
 * l10n_gcc_invoice super decides; the English source strings are returned
 * untranslated.
 */
export function gccInvoiceTitle(input: {
  readonly companyCountryCode: string | null;
  readonly invoiceType: SaInvoiceType | null;
}): string | null {
  if (input.companyCountryCode !== 'SA') return null;
  return input.invoiceType === 'simplified' ? 'Simplified Tax Invoice' : 'Tax Invoice';
}

/**
 * The account.move override of _l10n_sa_is_phase_1_applicable
 * (account_move.py:50-52): the mixin rule plus a posted move.
 */
export function isPhase1ApplicableForMove(
  input: ZatcaPhase1Applicability & { readonly state: string },
): boolean {
  return isPhase1Applicable(input) && input.state === 'posted';
}

/**
 * _compute_show_delivery_date (account_move.py:55-60). Null means the account
 * super result is kept; for SA sale documents the delivery date is shown.
 */
export function computeShowDeliveryDate(input: {
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
}): boolean | null {
  if (input.countryCode !== 'SA') return null;
  return input.isSaleDocument;
}

/**
 * _compute_show_l10n_sa_reason (account_move.py:63-66): the ZATCA reason is
 * shown on refunds and on debit-note invoices.
 */
export function computeShowL10nSaReason(input: {
  readonly countryCode: string | null;
  readonly moveType: SaMoveType;
  readonly debitOriginId: number | null;
}): boolean {
  return (
    input.countryCode === 'SA' &&
    (input.moveType === 'out_refund' ||
      (input.moveType === 'out_invoice' && input.debitOriginId !== null))
  );
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

const utcDateKey = (date: Date): string =>
  `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/**
 * _get_normalized_l10n_sa_confirmation_datetime (account_move.py:96-105).
 *
 * Caps the confirmation datetime at "now" in Asia/Riyadh: a future invoice
 * date raises UserError; otherwise the result is min(now, invoice_date at
 * invoice_time or the current Riyadh time), converted back to UTC. `now` is
 * injected so the three Odoo test vectors are reproducible.
 */
export function normalizeConfirmationDatetime(
  invoiceDate: Date,
  invoiceTime: SaTime | null,
  now: Date,
): Date {
  const nowSa = wallTimeInTimeZone(now);
  const nowSaDateKey = `${pad(nowSa.year, 4)}-${pad(nowSa.month)}-${pad(nowSa.day)}`;
  if (utcDateKey(invoiceDate) > nowSaDateKey) {
    throw new SaError(
      'user',
      'future_invoice_date',
      'Please set the Invoice Date to be either less than or equal to today as per the Asia/Riyadh time zone, since ZATCA does not allow future-dated invoicing.',
    );
  }
  const selected = invoiceTime ?? { hour: nowSa.hour, minute: nowSa.minute, second: nowSa.second };
  const combined = instantFromWallTime({
    year: invoiceDate.getUTCFullYear(),
    month: invoiceDate.getUTCMonth() + 1,
    day: invoiceDate.getUTCDate(),
    hour: selected.hour,
    minute: selected.minute,
    second: selected.second,
  });
  return combined.getTime() < now.getTime() ? combined : now;
}

/** get_l10n_sa_confirmation_datetime_sa_tz (account_move.py:80-82). */
export function formatConfirmationDatetimeInRiyadh(confirmationDatetime: Date): string {
  return formatRiyadhDateTime(confirmationDatetime, '\n');
}

/**
 * The account.move.write branch (account_move.py:107-115): when an invoice
 * date is written, the Riyadh time of day of the stored confirmation datetime
 * is kept and the datetime is normalized again. Null means no write.
 */
export function renormalizeOnInvoiceDateWrite(input: {
  readonly confirmationDatetime: Date | null;
  readonly invoiceDate: Date;
  readonly now: Date;
}): Date | null {
  if (input.confirmationDatetime === null) return null;
  const sa = wallTimeInTimeZone(input.confirmationDatetime);
  return normalizeConfirmationDatetime(
    input.invoiceDate,
    { hour: sa.hour, minute: sa.minute, second: sa.second },
    input.now,
  );
}

/**
 * _post (account_move.py:68-78): for posted SA sale documents fill a missing
 * confirmation datetime (normalized) and a missing delivery date. Omitted keys
 * mean no write.
 */
export function postWriteValues(input: {
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly confirmationDatetime: Date | null;
  readonly deliveryDate: Date | null;
  readonly invoiceDate: Date;
  readonly now: Date;
}): { readonly confirmationDatetime?: Date; readonly deliveryDate?: Date } {
  if (input.countryCode !== 'SA' || !input.isSaleDocument) return {};
  const values: { confirmationDatetime?: Date; deliveryDate?: Date } = {};
  if (input.confirmationDatetime === null) {
    values.confirmationDatetime = normalizeConfirmationDatetime(input.invoiceDate, null, input.now);
  }
  if (input.deliveryDate === null) values.deliveryDate = input.invoiceDate;
  return values;
}

/** _get_l10n_sa_totals (account_move.py:84-89). */
export function getL10nSaTotals(input: {
  readonly amountTotalSigned: number;
  readonly amountTaxSigned: number;
}): ZatcaTotals {
  return { totalAmount: input.amountTotalSigned, totalTax: input.amountTaxSigned };
}

/** _l10n_sa_is_legal (account_move.py:91-94). */
export function isZatcaLegal(input: {
  readonly companyCountryCode: string | null;
  readonly state: string;
  readonly qrCodeStr: string | null;
}): boolean {
  return input.companyCountryCode === 'SA' && input.state === 'posted' && Boolean(input.qrCodeStr);
}
