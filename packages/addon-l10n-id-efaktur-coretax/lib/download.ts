// Download pre-checks, document linking and export helpers.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/account_move.py:285-375
// (download_efaktur), models/efaktur_document.py:28-95 (_compute_name,
// action_download, _generate_xml) and controllers/download_efaktur.py:10-42.

import { validateTaxGroups, type EfakturTaxGroupLine } from './tax-groups';

/** The model name the download views and controller address. */
export const DOCUMENT_MODEL = 'l10n_id_efaktur_coretax.document';

/**
 * `download_efaktur` multi-company guard (account_move.py:292-296): Odoo
 * raises UserError when the selected moves span several companies.
 */
export function checkDownloadCompanies(companyIds: readonly number[]): string | null {
  return new Set(companyIds).size > 1
    ? 'You are not allowed to generate e-Faktur document from invoices coming from different companies'
    : null;
}

/** The commercial-partner fields the download pre-checks read (account_move.py:301-308). */
export interface EfakturDownloadPartner {
  readonly name: string;
  readonly documentType: string;
  readonly documentNumber: string | null;
  readonly vat: string | null;
  readonly countryCode: string | null;
}

/** One invoice as the download pre-checks see it (account_move.py:311-334). */
export interface EfakturDownloadInvoice {
  readonly name: string;
  readonly state: string;
  readonly companyCountryCode: string | null;
  readonly moveType: string;
  readonly kodeTransaksi: string | null;
  readonly addInfo07: string | null;
  readonly facilityInfo07: string | null;
  readonly addInfo08: string | null;
  readonly facilityInfo08: string | null;
  readonly hasLineTaxes: boolean;
  /** `invoice_line_ids._get_downpayment_lines()` is non-empty (account module). */
  readonly hasDownPaymentLines: boolean;
  /** The negative-line dispatch left a negative base line (see remainingNegativeBaseLines). */
  readonly hasUndistributedNegativeLine: boolean;
  readonly taxGroupLines: readonly EfakturTaxGroupLine[];
}

/** Everything the pre-download validation needs from the recordset. */
export interface EfakturDownloadInput {
  readonly companyVat: string | null;
  readonly partners: readonly EfakturDownloadPartner[];
  readonly invoices: readonly EfakturDownloadInvoice[];
}

/**
 * The body of `download_efaktur` before the document is created
 * (account_move.py:298-340): company VAT, customer data, per-invoice checks and
 * the tax-group validation, in Odoo's order. Returns the raw messages; pass
 * them to {@link formatDownloadValidationError}. The down-payment and
 * negative-line checks are inputs because their detection lives in account.
 */
export function collectDownloadErrors(input: EfakturDownloadInput): string[] {
  const errors: string[] = [];
  if (!input.companyVat) errors.push("Your company's VAT hasn't been configured yet");

  for (const partner of input.partners) {
    if (partner.documentType !== 'TIN' && !partner.documentNumber) {
      errors.push(`Document number for customer ${partner.name} hasn't been filled in`);
    }
    if (!partner.vat) errors.push(`NPWP for customer ${partner.name} hasn't been filled in yet`);
    if (!partner.countryCode) errors.push(`No country is set for customer ${partner.name}`);
  }

  for (const invoice of input.invoices) {
    if (invoice.state === 'draft') errors.push(`Invoice ${invoice.name} is in draft state`);
    if (invoice.companyCountryCode !== 'ID') {
      errors.push(`Invoice ${invoice.name} is not under Indonesian company`);
    }
    if (invoice.moveType !== 'out_invoice') errors.push(`Entry ${invoice.name} is not an invoice`);
    if (!invoice.hasLineTaxes) {
      errors.push(`Invoice ${invoice.name} does not contain any taxes`);
    }
    if (invoice.kodeTransaksi === '07' && !(invoice.addInfo07 && invoice.facilityInfo07)) {
      errors.push(
        `Invoice ${invoice.name} doesn't contain the Additional info and Facility Stamp yet (Kode 07)`,
      );
    }
    if (invoice.kodeTransaksi === '08' && !(invoice.addInfo08 && invoice.facilityInfo08)) {
      errors.push(
        `Invoice ${invoice.name} doesn't contain the Additional info and Facility Stamp yet (Kode 08)`,
      );
    }
    if (invoice.hasDownPaymentLines) {
      errors.push(
        'Coretax e-Faktur does not support XML uploads for transactions involving down payments. ' +
          'Please enter these transactions manually into the Coretax system',
      );
    }
    if (invoice.hasUndistributedNegativeLine) {
      errors.push(
        `Invoice ${invoice.name} contains a negative line that could not be distributed over the other lines, ` +
          'because no other line carries the same taxes or because it exceeds their total. Please ' +
          'align the taxes or enter this transaction manually into the Coretax system',
      );
    }
    errors.push(
      ...validateTaxGroups({
        name: invoice.name,
        kodeTransaksi: invoice.kodeTransaksi,
        lines: invoice.taxGroupLines,
      }),
    );
  }
  return errors;
}

/**
 * The ValidationError body of `download_efaktur` (account_move.py:343-345):
 * the reason header followed by " - " bullets. Null when there is nothing to
 * report, matching Odoo's no-raise path.
 */
export function formatDownloadValidationError(errors: readonly string[]): string | null {
  if (errors.length === 0) return null;
  return ['Unable to download E-faktur for the following reason(s):', ...errors].join('\n - ');
}

/** What Odoo does after validation when a document is (or is not) already linked. */
export type EfakturDocumentLinkDecision = 'create' | 'download' | 'redirect';

/** The document-link state `download_efaktur` inspects (account_move.py:350-369). */
export interface EfakturDocumentLinkInput {
  /** Distinct documents linked to the selected invoices. */
  readonly documentIds: readonly number[];
  /** Union of the invoices already inside those documents. */
  readonly documentInvoiceIds: readonly number[];
  readonly selectedInvoiceIds: readonly number[];
}

/**
 * `download_efaktur` document branch (account_move.py:350-369): with no
 * document Odoo creates one, with an exact match it downloads, and a partial
 * or multiple match redirects to the documents.
 */
export function documentLinkDecision(input: EfakturDocumentLinkInput): EfakturDocumentLinkDecision {
  if (input.documentIds.length === 0) return 'create';
  if (input.documentIds.length > 1) return 'redirect';
  const documentInvoices = new Set(input.documentInvoiceIds);
  const selected = new Set(input.selectedInvoiceIds);
  const same =
    documentInvoices.size === selected.size &&
    [...selected].every((id) => documentInvoices.has(id));
  return same ? 'download' : 'redirect';
}

/** `download_efaktur` RedirectWarning message (account_move.py:366-367). */
export const DOCUMENT_MISMATCH_MESSAGE =
  'The selected invoices are partially part of one or more e-faktur documents.\n' +
  'Please download them from the e-faktur documents directly.';

/** The ir.actions.act_window Odoo builds for the RedirectWarning (account_move.py:357-365). */
export interface EfakturRedirectAction {
  name: string;
  view_mode: string;
  res_model: string;
  type: 'ir.actions.act_window';
  views: [false, string][];
  domain: [string, string, number[]][];
}

/** The redirect action for the mismatch branch; the domain carries the documents. */
export function documentMismatchAction(documentIds: readonly number[]): EfakturRedirectAction {
  return {
    name: 'Document Mismatch',
    view_mode: 'list',
    res_model: DOCUMENT_MODEL,
    type: 'ir.actions.act_window',
    views: [
      [false, 'list'],
      [false, 'form'],
    ],
    domain: [['id', 'in', [...documentIds]]],
  };
}

/**
 * `EfakturDocument._compute_name` (efaktur_document.py:26-36): "YYYYMMDD -
 * Efaktur (first....last)" over the invoices sorted by name; one invoice is
 * not repeated and an empty document leaves the parentheses empty.
 */
export function documentName(today: string, invoiceNames: readonly string[]): string {
  const compactDate = today.slice(0, 10).replaceAll('-', '');
  const sorted = [...invoiceNames].sort();
  const names =
    sorted.length === 0
      ? []
      : sorted.length === 1
        ? [sorted[0]]
        : [sorted[0], sorted[sorted.length - 1]];
  return `${compactDate} - Efaktur (${names.join('....')})`;
}

/**
 * The attachment name in `_generate_xml` (efaktur_document.py:59-62, :71-75):
 * "efaktur_" plus Odoo's datetime string with the space replaced by '_'.
 */
export function attachmentFileName(dateTime: string): string {
  return `efaktur_${dateTime.replace('T', ' ').replaceAll(' ', '_')}.xml`;
}

/** The download route of action_download (efaktur_document.py:38-46). */
export function downloadAttachmentsUrl(attachmentIds: readonly number[]): string {
  return `/l10n_id_efaktur_coretax/download_attachments/${attachmentIds.join(',')}`;
}

/** The act_url action `action_download` returns. */
export function downloadAttachmentsAction(attachmentIds: readonly number[]): {
  type: 'ir.actions.act_url';
  url: string;
} {
  return { type: 'ir.actions.act_url', url: downloadAttachmentsUrl(attachmentIds) };
}

/**
 * The controller's export decision (download_efaktur.py:27-42): exactly one
 * attachment is served raw, anything else (including none) is zipped.
 */
export function downloadResponseKind(attachmentCount: number): 'attachment' | 'zip' {
  return attachmentCount === 1 ? 'attachment' : 'zip';
}

/** The zip file name: translated "efaktur" plus ".zip" (English source). */
export function zipFileName(): string {
  return 'efaktur.zip';
}

/** One invoice as `_generate_xml` validates it (efaktur_document.py:52-58). */
export interface EfakturDocumentInvoice {
  readonly name: string;
  readonly kodeTransaksi: string | null;
  readonly moveType: string;
}

/** The UserError `_generate_xml` raises, or null when generation may proceed. */
export interface EfakturDocumentGenerationError {
  readonly code: 'missing_transaction_code' | 'not_customer_invoice';
  readonly message: string;
}

/**
 * `_generate_xml` guards (efaktur_document.py:52-58): a missing transaction
 * code is reported first, then entries that are not customer invoices.
 */
export function documentGenerationError(
  invoices: readonly EfakturDocumentInvoice[],
): EfakturDocumentGenerationError | null {
  const missingCode = invoices.filter((invoice) => !invoice.kodeTransaksi);
  if (missingCode.length > 0) {
    return {
      code: 'missing_transaction_code',
      message: `Some documents don't have a transaction code: ${missingCode.map((invoice) => invoice.name).join(', ')}`,
    };
  }
  const nonInvoice = invoices.filter((invoice) => invoice.moveType !== 'out_invoice');
  if (nonInvoice.length > 0) {
    return {
      code: 'not_customer_invoice',
      message: `Some documents are not Customer Invoices: ${nonInvoice.map((invoice) => invoice.name).join(', ')}`,
    };
  }
  return null;
}

/** The chatter message `_generate_xml` posts (efaktur_document.py:77-85). */
export function generationMessage(regenerate: boolean): string {
  return regenerate
    ? 'The e-Faktur report has been re-generated'
    : 'The e-Faktur report has been generated';
}
