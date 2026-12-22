// Pure port of the DIN 5008 document information block, document title and
// date formatting.
//
// Source: odoo-old/addons/l10n_din5008/report/din5008_report.xml:199-295 and
// odoo-old/addons/l10n_din5008/report/din5008_base_document_layout.xml:3-32
// (Odoo 20). The QWeb tables, the account.move tax identifier line and the
// report rendering stay in the caller.

import { parseCalendarDate, type CalendarDate } from './calendar-date';

/**
 * The QWeb date format `dd.MM.yyyy`: 2026-12-22 renders as 22.12.2026.
 * Day and month are two digits; the year keeps its digits.
 */
export function formatDdMmYyyy(value: CalendarDate): string {
  const { year, month, day } = parseCalendarDate(value);
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
}

/** The h2 fallback title of the wizard preview (din5008_report.xml:106). */
export const PREVIEW_DOCUMENT_TITLE = 'Invoice';

export interface DocumentTitleInput {
  readonly moveType: string;
  readonly state?: string | null;
  /** `'is_self_billing' in journal._fields and journal.is_self_billing`. */
  readonly isSelfBilling?: boolean;
}

/**
 * The h2 title of `din5008_document_title` (din5008_report.xml:272-295).
 * Returns '' when Odoo renders no title: an unsupported move type, or an
 * out_invoice in another state.
 */
export function documentTitle(input: DocumentTitleInput): string {
  switch (input.moveType) {
    case 'out_invoice':
      if (input.state === 'posted') return 'Invoice';
      if (input.state === 'draft') return 'Draft Invoice';
      if (input.state === 'cancel') return 'Cancelled Invoice';
      return '';
    case 'out_refund':
      return 'Credit Note';
    case 'in_refund':
      return input.isSelfBilling ? 'Self Billing Credit Note' : 'Vendor Credit Note';
    case 'in_invoice':
      return input.isSelfBilling ? 'Self Billing' : 'Vendor Bill';
    default:
      return '';
  }
}

/** A label/value row of an information table. */
export interface InformationRow {
  readonly label: string;
  readonly value: string;
}

/** One row of the invoice information block. */
export type InformationBlockRow =
  | { readonly kind: 'field'; readonly label: string; readonly value: string }
  | { readonly kind: 'spacer' }
  | { readonly kind: 'identifier'; readonly value: string };

export interface InvoiceInformationInput {
  readonly name?: string | null;
  readonly invoiceDate?: CalendarDate | null;
  readonly invoiceDateDue?: CalendarDate | null;
  readonly deliveryDate?: CalendarDate | null;
  /** `o.invoice_incoterm_id.code`; null/undefined when no incoterm is set. */
  readonly incotermCode?: string | null;
  readonly incotermLocation?: string | null;
  readonly invoiceOrigin?: string | null;
  readonly ref?: string | null;
  /** `o.partner_id` is set. */
  readonly hasPartner: boolean;
  /** `o.partner_id.commercial_partner_id == o.partner_id`. */
  readonly commercialPartnerIsInvoicePartner?: boolean;
  /** `o.partner_id.commercial_partner_id.vat`. */
  readonly commercialPartnerVat?: string | null;
  /** `o._get_document_partner_ident_line()`; account owns its resolution. */
  readonly partnerIdentifierLine?: string | null;
}

/**
 * The rows of the invoice information block (din5008_report.xml:201-243), in
 * QWeb order. The identifier row follows a spacer and renders only when the
 * invoice partner is its own commercial entity and that partner has a VAT.
 */
export function invoiceInformationRows(input: InvoiceInformationInput): InformationBlockRow[] {
  const rows: InformationBlockRow[] = [];
  if (input.name) {
    rows.push({ kind: 'field', label: 'Invoice No.', value: input.name });
  }
  if (input.invoiceDate) {
    rows.push({ kind: 'field', label: 'Invoice Date', value: formatDdMmYyyy(input.invoiceDate) });
  }
  if (input.invoiceDateDue) {
    rows.push({
      kind: 'field',
      label: 'Invoice Due Date',
      value: formatDdMmYyyy(input.invoiceDateDue),
    });
  }
  if (input.deliveryDate) {
    rows.push({ kind: 'field', label: 'Delivery Date', value: formatDdMmYyyy(input.deliveryDate) });
  }
  if (input.incotermCode != null) {
    rows.push({
      kind: 'field',
      label: 'Incoterm',
      value: input.incotermLocation
        ? `${input.incotermCode} - ${input.incotermLocation}`
        : input.incotermCode,
    });
  }
  if (input.invoiceOrigin) {
    rows.push({ kind: 'field', label: 'Source', value: input.invoiceOrigin });
  }
  if (input.ref) {
    rows.push({ kind: 'field', label: 'Reference', value: input.ref });
  }
  if (input.hasPartner) {
    rows.push({ kind: 'spacer' });
    if (input.commercialPartnerIsInvoicePartner && input.commercialPartnerVat) {
      rows.push({ kind: 'identifier', value: input.partnerIdentifierLine ?? '' });
    }
  }
  return rows;
}

/** The fixed invoice sequence of the wizard preview (din5008_base_document_layout.xml:10). */
export const PREVIEW_INVOICE_SEQUENCE = '12345';

/** The fixed reference of the wizard preview (din5008_base_document_layout.xml:26). */
export const PREVIEW_REFERENCE = 'SO/2021/45678';

export interface PreviewInformationInput {
  readonly invoiceDate: CalendarDate;
  readonly dueDate: CalendarDate;
  readonly deliveryDate: CalendarDate;
}

/**
 * The wizard preview rows (din5008_base_document_layout.xml:8-27), all
 * unconditional: the invoice number is INV/<invoice year>/12345 and the
 * reference is the fixed sample SO/2021/45678.
 */
export function previewInformationRows(input: PreviewInformationInput): InformationRow[] {
  const { year } = parseCalendarDate(input.invoiceDate);
  return [
    { label: 'Invoice No.:', value: `INV/${year}/${PREVIEW_INVOICE_SEQUENCE}` },
    { label: 'Invoice Date:', value: formatDdMmYyyy(input.invoiceDate) },
    { label: 'Due Date:', value: formatDdMmYyyy(input.dueDate) },
    { label: 'Delivery Date:', value: formatDdMmYyyy(input.deliveryDate) },
    { label: 'Reference:', value: PREVIEW_REFERENCE },
  ];
}
