import { SII_INCLUDED_DOCUMENT_CODES } from './document-types';

/** Document type codes whose SII taxes are shown separately (account_move.py:181-183). */
export const SII_INCLUDED_CODES = SII_INCLUDED_DOCUMENT_CODES;

/** account_move.py:181-183 `_l10n_cl_include_sii`. */
export function includeSii(documentTypeCode: string | null | undefined): boolean {
  return SII_INCLUDED_CODES.includes(documentTypeCode ?? '');
}

/** account_move.py:122-123 `_l10n_cl_get_formatted_sequence`: prefix + 6-digit folio. */
export function formattedSequence(docCodePrefix: string, number = 0): string {
  const sign = number < 0 ? '-' : '';
  const digits = Math.abs(number)
    .toString()
    .padStart(6 - sign.length, '0');
  return `${docCodePrefix} ${sign}${digits}`;
}

export interface ClStartingSequenceInput {
  readonly useDocuments: boolean;
  readonly companyFiscalCountryCode: string | null;
  /** Document type prefix; null when no document type is selected (Odoo calls super()). */
  readonly docCodePrefix: string | null;
}

/**
 * account_move.py:125-131 `_get_starting_sequence`: with documents in a CL
 * fiscal company the sequence starts at the document type prefix and folio 0;
 * null means Odoo delegates to the base implementation (not modelled).
 */
export function startingSequence(input: ClStartingSequenceInput): string | null {
  if (!input.useDocuments || input.companyFiscalCountryCode !== 'CL') return null;
  if (!input.docCodePrefix) return null;
  return formattedSequence(input.docCodePrefix);
}

export interface ClInvoiceReportInput {
  readonly useDocuments: boolean;
  readonly companyFiscalCountryCode: string | null;
  readonly moveType: string;
  readonly documentTypeCode: string | null;
}

/**
 * account_move.py:149-159 `_get_name_invoice_report`: the Chilean report for
 * customer invoices/refunds and for the vendor purchase invoice (code 46);
 * null means Odoo delegates to the base report (not modelled).
 */
export function invoiceReportName(input: ClInvoiceReportInput): string | null {
  if (
    input.useDocuments &&
    input.companyFiscalCountryCode === 'CL' &&
    (input.moveType === 'out_invoice' ||
      input.moveType === 'out_refund' ||
      input.documentTypeCode === '46')
  ) {
    return 'l10n_cl.report_invoice_document';
  }
  return null;
}

export interface ClManualDocumentNumberInput {
  readonly journalCountryCode: string | null;
  readonly journalType: string;
  readonly docTypeIsVendor: boolean;
}

/**
 * account_move.py:185-188 `_is_manual_document_number`: a CL purchase journal
 * with a non-vendor document type is manual; null means Odoo delegates to the
 * base implementation (not modelled).
 */
export function isManualDocumentNumber(input: ClManualDocumentNumberInput): boolean | null {
  if (input.journalCountryCode === 'CL') {
    return input.journalType === 'purchase' && !input.docTypeIsVendor;
  }
  return null;
}

/** account_move.py:114-117 `_l10n_cl_onchange_journal`: resets the document type in a CL company. */
export function onchangeJournalResetsDocumentType(companyCountryCode: string | null): boolean {
  return companyCountryCode === 'CL';
}

/** account_move.py:133-147 `_get_last_sequence_domain`: move types by document type family. */
export function moveTypesForDocumentType(isVendorDocumentType: boolean): readonly string[] {
  return isVendorDocumentType ? ['in_invoice', 'in_refund'] : ['out_invoice', 'out_refund'];
}

/** The account.tax.group fields the SII report total decision reads. */
export interface ClTaxGroupSummary {
  readonly id: number;
  readonly l10nClSiiCode: number | null;
}

/**
 * account_move.py:164-179 `_l10n_cl_get_invoice_totals_for_report`: the tax
 * groups to exclude from the totals summary are those present in the totals
 * whose SII code is 14 (VAT). An empty result keeps the totals untouched.
 */
export function siiTaxGroupIdsToExclude(
  groups: readonly ClTaxGroupSummary[],
  taxGroupIdsInTotals: readonly number[],
): readonly number[] {
  const inTotals = new Set(taxGroupIdsInTotals);
  return groups
    .filter((group) => inTotals.has(group.id) && group.l10nClSiiCode === 14)
    .map((group) => group.id);
}

/**
 * account_move.py:288-296 `_compute_tax_totals`: the Chilean report hides the
 * company-currency recap because its own tax grid already shows that info.
 */
export function displayTaxTotalsInCompanyCurrency(invoiceReport: string | null): boolean {
  return invoiceReport !== 'l10n_cl.report_invoice_document';
}
