// Pure port of the Chile account.move decisions.
//
// Source: odoo-old/addons/l10n_cl/models/account_move.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM constraints/onchanges and SQL stay in the
// caller: these functions decide a domain, a validation message, a sequence
// name or a report name from plain values.
import { pythonIntPad } from './python-compat';

/** `SII_VAT` (account_move.py:11): the Internal Revenue Service's RUT. */
export const SII_VAT = '60805000-0';

/** One leaf of an Odoo domain: (field, operator, value). */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly DomainLeaf[];

/**
 * `_check_l10n_latam_document_number_is_numeric` (account_move.py:19-30):
 * for a Chilean company using documents, a DTE folio may contain only digits.
 * Returns Odoo's ValidationError message; the caller raises it.
 */
export function checkDocumentNumberIsNumeric(input: {
  readonly companyCountryCode: string | null;
  readonly useDocuments: boolean;
  readonly documentNumber: string | null | undefined;
}): string | null {
  if (
    input.companyCountryCode === 'CL' &&
    input.useDocuments &&
    input.documentNumber &&
    !/^[0-9]+$/.test(input.documentNumber)
  ) {
    return 'The DTE document number (folio) must contain only digits.';
  }
  return null;
}

/**
 * `_get_l10n_latam_documents_domain` (account_move.py:32-66): the document
 * types available for a move. Non-CL companies, or journals without document
 * use, fall back to the base module's domain, which the caller passes in.
 */
export function latamDocumentsDomain(input: {
  readonly fiscalCountryCode: string | null;
  readonly useDocuments: boolean;
  readonly journalType: string;
  readonly moveType: string;
  readonly companyPartnerTaxpayerType: string | null;
  readonly partnerTaxpayerType: string | null;
  readonly partnerVat: string | null;
  readonly partnerCountryCode: string | null;
  readonly baseDomain?: Domain;
}): Domain {
  if (input.fiscalCountryCode !== 'CL' || !input.useDocuments) {
    return input.baseDomain ?? [];
  }
  if (input.journalType === 'sale') {
    const domain: DomainLeaf[] = [['country_id.code', '=', 'CL']];
    if (input.moveType === 'in_invoice' || input.moveType === 'out_invoice') {
      domain.push(['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']]);
    } else if (input.moveType === 'in_refund' || input.moveType === 'out_refund') {
      domain.push(['internal_type', '=', 'credit_note']);
    }
    if (input.companyPartnerTaxpayerType === '1') {
      // VAT-affected companies cannot issue fee receipts.
      domain.push(['code', '!=', '71']);
    }
    return domain;
  }
  const internalType: DomainLeaf =
    input.moveType === 'in_refund'
      ? ['internal_type', '=', 'credit_note']
      : ['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']];
  const domain: DomainLeaf[] = [['country_id.code', '=', 'CL'], internalType];
  if (input.partnerTaxpayerType === '1' && input.partnerVat !== SII_VAT) {
    domain.push(['code', 'not in', ['39', '70', '71', '914', '911']]);
  } else if (input.partnerTaxpayerType === '1' && input.partnerVat === SII_VAT) {
    domain.push(['code', 'not in', ['39', '70', '71']]);
  } else if (input.partnerTaxpayerType === '2') {
    domain.push(['code', '=', '71']);
  } else if (input.partnerTaxpayerType === '3') {
    domain.push(['code', 'in', ['35', '38', '39', '41', '56', '61']]);
  } else if (input.partnerCountryCode !== 'CL' || input.partnerTaxpayerType === '4') {
    domain.push(['code', '=', '46']);
  } else {
    domain.push(['code', 'in', []]);
  }
  return domain;
}

/**
 * `_check_document_types_post` (account_move.py:68-112): the pre-post
 * document-type/partner consistency check, in Odoo's order. Returns the first
 * ValidationError message or null. `referenceDocTypeCodes` is null when the
 * `l10n_cl_reference_ids` field does not exist on the model.
 */
export function checkDocumentTypesPost(input: {
  readonly companyFiscalCountryCode: string | null;
  readonly journalType: string;
  readonly useDocuments: boolean;
  readonly partnerTaxpayerType: string | null;
  readonly partnerVat: string | null;
  readonly partnerCountryCode: string | null;
  readonly documentTypeCode: string | null;
  readonly referenceDocTypeCodes?: readonly string[] | null;
}): string | null {
  if (
    input.companyFiscalCountryCode !== 'CL' ||
    (input.journalType !== 'sale' && input.journalType !== 'purchase')
  ) {
    return null;
  }
  const taxpayer = input.partnerTaxpayerType;
  const vat = input.partnerVat;
  const country = input.partnerCountryCode;
  const docCode = input.documentTypeCode;
  const inList = (code: string | null, list: readonly string[]): boolean =>
    code !== null && list.includes(code);
  const references = input.referenceDocTypeCodes ?? null;
  if (
    input.journalType === 'purchase' &&
    taxpayer === '4' &&
    country !== 'CL' &&
    docCode === '61' &&
    references !== null &&
    references.includes('46')
  ) {
    return null;
  }
  if (
    (!taxpayer || !vat) &&
    country === 'CL' &&
    docCode &&
    !inList(docCode, ['35', '38', '39', '41'])
  ) {
    return 'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this customer';
  }
  if (input.journalType === 'sale' && input.useDocuments && country !== 'CL') {
    if (
      !(
        (taxpayer === '4' && inList(docCode, ['110', '111', '112'])) ||
        (taxpayer === '3' && inList(docCode, ['39', '41', '61', '56']))
      )
    ) {
      return 'Document types for foreign customers must be export type (codes 110, 111 or 112) or you should define the customer as an end consumer and use receipts (codes 39 or 41)';
    }
  }
  if (input.journalType === 'purchase' && input.useDocuments) {
    if (vat !== SII_VAT && docCode === '914') {
      return 'The DIN document is intended to be used only with RUT 60805000-0 (Tesorería General de La República)';
    }
    if ((!taxpayer || !vat) && country === 'CL' && !inList(docCode, ['35', '38', '39', '41'])) {
      return 'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this supplier';
    }
    if (taxpayer === '2' && !inList(docCode, ['70', '71', '56', '61'])) {
      return 'The tax payer type of this supplier is incorrect for the selected type of document.';
    }
    if (taxpayer === '1' || taxpayer === '3') {
      if (inList(docCode, ['70', '71'])) {
        return 'The tax payer type of this supplier is not entitled to deliver fees documents';
      }
      if (inList(docCode, ['110', '111', '112'])) {
        return 'The tax payer type of this supplier is not entitled to deliver imports documents';
      }
    }
    if ((taxpayer === '4' || country !== 'CL') && docCode !== '46') {
      return 'You need a journal without the use of documents for foreign suppliers';
    }
  }
  return null;
}

/**
 * `_l10n_cl_get_formatted_sequence` (account_move.py:122-123): the document
 * code prefix, a space and the number padded to six digits.
 */
export function formattedSequence(docCodePrefix: string | null, number = 0): string {
  return `${docCodePrefix} ${pythonIntPad(number, 6)}`;
}

/**
 * `_get_starting_sequence` (account_move.py:125-131): with documents in a CL
 * company the starting name is the document prefix and `000000`. Returns null
 * where Odoo calls super() (the caller's base sequence applies).
 */
export function startingSequence(input: {
  readonly useDocuments: boolean;
  readonly fiscalCountryCode: string | null;
  readonly documentTypeDocCodePrefix: string | null;
}): string | null {
  if (input.useDocuments && input.fiscalCountryCode === 'CL' && input.documentTypeDocCodePrefix) {
    return formattedSequence(input.documentTypeDocCodePrefix, 0);
  }
  return null;
}

/**
 * `_get_last_sequence_domain` (account_move.py:133-147): the extra filters on
 * top of the base condition when a CL company uses documents. `null` means
 * the base condition is unchanged.
 */
export interface LastSequenceFilter {
  /** The base `journal_id = %s` becomes `%s IS NOT NULL`. */
  readonly journalIdIsNotNull: true;
  /** `l10n_latam_document_type_id = %s`, 0 when the move has none. */
  readonly documentTypeId: number;
  /** `company_id = %s`, false when the move has no company. */
  readonly companyId: number | false;
  readonly moveTypes: readonly string[];
}

export function lastSequenceFilter(input: {
  readonly fiscalCountryCode: string | null;
  readonly useDocuments: boolean;
  readonly documentTypeId: number | null;
  readonly companyId: number | null;
  readonly documentTypeIsVendor: boolean;
}): LastSequenceFilter | null {
  if (input.fiscalCountryCode !== 'CL' || !input.useDocuments) return null;
  return {
    journalIdIsNotNull: true,
    documentTypeId: input.documentTypeId ?? 0,
    companyId: input.companyId ?? false,
    moveTypes: input.documentTypeIsVendor
      ? ['in_invoice', 'in_refund']
      : ['out_invoice', 'out_refund'],
  };
}

/**
 * `_get_name_invoice_report` (account_move.py:149-159): the Chilean invoice
 * report for out invoices/refunds and for the purchase invoice (46). Returns
 * null where Odoo calls super().
 */
export function invoiceReportName(input: {
  readonly useDocuments: boolean;
  readonly fiscalCountryCode: string | null;
  readonly moveType: string;
  readonly documentTypeCode: string | null;
}): string | null {
  if (
    input.useDocuments &&
    input.fiscalCountryCode === 'CL' &&
    (input.moveType === 'out_invoice' ||
      input.moveType === 'out_refund' ||
      input.documentTypeCode === '46')
  ) {
    return 'l10n_cl.report_invoice_document';
  }
  return null;
}

/**
 * `_l10n_cl_include_sii` (account_move.py:181-183): the SII lines are shown
 * for receipts, exports and the exempt invoice (34).
 */
export function includeSii(documentTypeCode: string | null): boolean {
  return (
    documentTypeCode !== null && ['39', '41', '110', '111', '112', '34'].includes(documentTypeCode)
  );
}

/**
 * `_is_manual_document_number` (account_move.py:185-188): a CL purchase
 * journal is numbered manually unless its document type is the vendor
 * purchase invoice. Non-CL journals keep the base l10n_latam answer
 * (purchase journals are manual, account_move.py:98-99 of that module).
 */
export function isManualDocumentNumber(input: {
  readonly journalCountryCode: string | null;
  readonly journalType: string;
  readonly documentTypeIsVendor: boolean;
  readonly baseResult?: boolean;
}): boolean {
  if (input.journalCountryCode === 'CL') {
    return input.journalType === 'purchase' && !input.documentTypeIsVendor;
  }
  return input.baseResult ?? input.journalType === 'purchase';
}
