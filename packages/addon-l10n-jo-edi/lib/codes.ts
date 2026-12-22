// Pure port of the move-level decisions of the Jordan e-invoicing addon.
// Source: odoo-old/addons/l10n_jo_edi/models/account_move.py and
// odoo-old/addons/l10n_jo_edi/__init__.py (Odoo 20 @ 67611077d3ee).
//
// Recordsets, ORM computes and the QWeb report stay with the caller: these
// functions decide a value, a state transition or the URL Odoo would build.

import type { JoEdiState, JoInvoiceType } from './types';

/** l10n_jo_edi_state selection values (account_move.py:19-25). */
export const JO_EDI_STATES: readonly JoEdiState[] = ['to_send', 'sent', 'demo'];

/** _compute_l10n_jo_edi_is_needed (account_move.py:69-75): Jordan customer invoices and refunds. */
export function joIsEdiNeeded(countryCode: string | null, moveType: string): boolean {
  return countryCode === 'JO' && (moveType === 'out_invoice' || moveType === 'out_refund');
}

/**
 * _compute_l10n_jo_edi_uuid (account_move.py:83-87): a needed invoice without
 * a UUID gets a generated one; every other invoice keeps its value.
 */
export function joInvoiceUuid(input: {
  readonly isNeeded: boolean;
  readonly current: string | null;
  /** Odoo's uuid.uuid4(); injectable for a deterministic test. */
  readonly generate?: () => string;
}): string | null {
  if (input.isNeeded && !input.current) {
    return (input.generate ?? (() => globalThis.crypto.randomUUID()))();
  }
  return input.current;
}

/**
 * _compute_l10n_jo_edi_invoice_type (account_move.py:98-107): a needed
 * invoice takes the commercial partner's country, except that a manually
 * chosen 'development' area is preserved. No country leaves it unset.
 */
export function joInvoiceType(input: {
  readonly isNeeded: boolean;
  readonly current: JoInvoiceType | null;
  readonly commercialPartnerCountryCode: string | null;
}): JoInvoiceType | null {
  if (!input.isNeeded || input.current === 'development') {
    return input.current;
  }
  if (input.commercialPartnerCountryCode === 'JO') {
    return 'local';
  }
  if (input.commercialPartnerCountryCode) {
    return 'export';
  }
  return null;
}

const JO_SCOPE_CODES: Readonly<Record<JoInvoiceType, string>> = {
  local: '0',
  export: '1',
  development: '2',
  transit: '3',
  foreign: '4',
  freezone: '5',
};

/** _get_invoice_scope_code (account_move.py:153-161): unset falls back to '0'. */
export function joInvoiceScopeCode(invoiceType: string | null): string {
  return (invoiceType && JO_SCOPE_CODES[invoiceType as JoInvoiceType]) || '0';
}

/**
 * _get_invoice_payment_method_code (account_move.py:163-164): a cash journal
 * is '1', anything else (including no payment method line) is '2'.
 */
export function joInvoicePaymentMethodCode(journalType: string | null): string {
  return journalType === 'cash' ? '1' : '2';
}

const JO_TAXPAYER_TYPE_CODES: Readonly<Record<string, string>> = {
  income: '1',
  sales: '2',
  special: '3',
};

/** _get_invoice_tax_payer_type_code (account_move.py:166-171): unset falls back to '1'. */
export function joInvoiceTaxPayerTypeCode(taxPayerType: string | null): string {
  return (taxPayerType && JO_TAXPAYER_TYPE_CODES[taxPayerType]) || '1';
}

/** InvoiceTypeCode text (account_edi_xml_ubl_21_jo.py:145): 381 for a refund, else 388. */
export function joInvoiceTypeCode(moveType: string): '381' | '388' {
  return moveType === 'out_refund' ? '381' : '388';
}

/**
 * InvoiceTypeCode name attribute (account_edi_xml_ubl_21_jo.py:149-150):
 * scope + payment method + taxpayer type, three single digits.
 */
export function joInvoiceTypeCodeName(input: {
  readonly invoiceType: string | null;
  readonly journalType: string | null;
  readonly taxPayerType: string | null;
}): string {
  return (
    joInvoiceScopeCode(input.invoiceType) +
    joInvoicePaymentMethodCode(input.journalType) +
    joInvoiceTaxPayerTypeCode(input.taxPayerType)
  );
}

/** _is_sales_refund (account_move.py:149-151): a refund from a sales-tax registered company. */
export function joIsSalesRefund(taxPayerType: string | null, moveType: string): boolean {
  return taxPayerType === 'sales' && moveType === 'out_refund';
}

/** _l10n_jo_edi_is_legal (account_move.py:145-147): sent with a QR code. */
export function joIsLegal(state: string | null, qr: string | null): boolean {
  return state === 'sent' && Boolean(qr);
}

/**
 * _get_name_invoice_report (account_move.py:196-201): a sent (or demo) invoice
 * with its XML attachment uses the Jordan report, else the base report name.
 */
export function joInvoiceReportName(input: {
  readonly state: string | null;
  readonly hasXmlAttachment: boolean;
}): string | null {
  if ((input.state === 'sent' || input.state === 'demo') && input.hasXmlAttachment) {
    return 'l10n_jo_edi.report_invoice_document';
  }
  return null;
}

/**
 * _compute_preferred_payment_method_line_id (account_move.py:109-120): the
 * journal type the payment method search prefers. The search itself stays out.
 */
export function joExpectedPaymentJournalType(input: {
  readonly isCompany: boolean;
  readonly hasParent: boolean;
}): 'bank' | 'cash' {
  return input.isCompany || input.hasParent ? 'bank' : 'cash';
}

/** _compute_l10n_jo_edi_computed_xml (account_move.py:89-96): only posted, needed invoices export XML. */
export function joShouldComputeXml(state: string | null, isNeeded: boolean): boolean {
  return state === 'posted' && isNeeded;
}

/** _post (account_move.py:190-194): a needed invoice enters the 'to_send' state on posting. */
export function joPostState(isNeeded: boolean): 'to_send' | null {
  return isNeeded ? 'to_send' : null;
}

/** button_draft (account_move.py:173-182): the reset values of an invoice sent back to draft. */
export function joDraftResetValues(): {
  readonly error: null;
  readonly state: null;
  readonly qr: null;
} {
  return { error: null, state: null, qr: null };
}

/** _mark_sent_jo_edi (account_move.py:295-297): 'demo' in demo mode, else 'sent', and the error is cleared. */
export function joSentState(demoMode: boolean): 'sent' | 'demo' {
  return demoMode ? 'demo' : 'sent';
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:77-81): a submitted
 * invoice cannot be reset to draft, whatever the base compute decided.
 */
export function joShowResetToDraft(state: string | null, current: boolean): boolean {
  return state === 'sent' ? false : current;
}

/** _get_fields_to_detach (account_move.py:184-188): the XML attachment file is detached on copy. */
export function joFieldsToDetach(fields: readonly string[]): string[] {
  return [...fields, 'l10n_jo_edi_xml_attachment_file'];
}

/** _l10n_jo_edi_get_xml_attachment_name (account_move.py:229-230): slashes become underscores. */
export function joXmlAttachmentName(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_edi.xml`;
}

/**
 * _l10n_jo_edi_get_computed_xml_url (account_move.py:122-132): the /web/content
 * URL of the computed XML binary field.
 */
export function joComputedXmlUrl(input: {
  readonly model: string;
  readonly id: number;
  readonly filename: string;
}): string {
  const params = new URLSearchParams({
    model: input.model,
    id: String(input.id),
    field: 'l10n_jo_edi_computed_xml',
    filename: input.filename,
    mimetype: 'application/xml',
    download: 'true',
  });
  return `/web/content/?${params.toString()}`;
}

/**
 * _l10n_jo_qr_code_src (account_move.py:134-143): the barcode report URL of the
 * stored QR. An unset Char is False in Odoo, which url_encode renders 'False'.
 */
export function joQrCodeSrc(qr: string | null): string {
  const params = new URLSearchParams({
    barcode_type: 'QR',
    quiet: '0',
    value: qr ?? 'False',
    width: '200',
    height: '200',
  });
  return `/report/barcode/?${params.toString()}`;
}

/**
 * _post_init_hook (__init__.py:4-8): companies on the Jordan chart round taxes
 * globally. The chart template name is the only input; the search stays out.
 */
export function joPostInitRounding(chartTemplate: string | null): 'round_globally' | null {
  return chartTemplate === 'jo_standard' ? 'round_globally' : null;
}
