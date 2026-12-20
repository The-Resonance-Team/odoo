import { CL_DOCUMENT_TYPES, type ClDocumentTypeBundleRow } from './bundle';

/** RUT of the Tesorería General de la República (account_move.py:11). */
export const SII_VAT = '60805000-0';

/** Export document type codes (110 invoice, 111 debit note, 112 credit note). */
export const EXPORT_DOCUMENT_CODES: readonly string[] = ['110', '111', '112'];
/** Document type codes whose SII taxes are shown separately (account_move.py:181-183). */
export const SII_INCLUDED_DOCUMENT_CODES: readonly string[] = [
  '39',
  '41',
  '110',
  '111',
  '112',
  '34',
];
/** Receipt document type codes (39 boleta, 41 exempt receipt). */
export const TICKET_DOCUMENT_CODES: readonly string[] = ['39', '41'];
/** Electronic purchase invoice; the only vendor document type. */
export const VENDOR_DOCUMENT_CODE = '46';

/** Codes excluded from the customer domain of a VAT-affected company. */
export const SALE_CODES_EXCLUDED_FOR_VAT_AFFECTED: readonly string[] = ['39', '70', '71'];
/** Purchase codes not offered to a VAT-affected partner that is not the TGR. */
export const PURCHASE_CODES_EXCLUDED_FOR_VAT_AFFECTED: readonly string[] = [
  '39',
  '70',
  '71',
  '914',
  '911',
];
/** Purchase codes for end-consumer receipts. */
export const END_CONSUMER_DOCUMENT_CODES: readonly string[] = ['35', '38', '39', '41', '56', '61'];
/** Document types that stay available without a taxpayer type or VAT. */
export const TAXPAYER_EXEMPT_DOCUMENT_CODES: readonly string[] = ['35', '38', '39', '41'];
/** Fee document codes. */
export const FEE_DOCUMENT_CODES: readonly string[] = ['70', '71', '56', '61'];
/** Receipt codes accepted for a foreign end consumer. */
export const FOREIGN_CONSUMER_RECEIPT_CODES: readonly string[] = ['39', '41', '61', '56'];

export function documentTypeByXmlid(
  xmlid: string,
  types: readonly ClDocumentTypeBundleRow[] = CL_DOCUMENT_TYPES,
): ClDocumentTypeBundleRow | undefined {
  return types.find((row) => row.xmlid === xmlid);
}

/**
 * l10n_latam_document_type.py:22-34 `_format_document_number`. Chile zero-fills
 * the folio to 6 digits; an empty number stays False. Non-CL countries return
 * null: the base-module branch is not modelled.
 */
export function formatDocumentNumber(
  countryCode: string | null,
  documentNumber: string | null | undefined,
): string | false | null {
  if (countryCode !== 'CL') return null;
  if (!documentNumber) return false;
  return zfill(documentNumber, 6);
}

/** Python str.zfill: the sign, if any, comes before the padding. */
function zfill(value: string, width: number): string {
  if (value.length >= width) return value;
  const sign = value.startsWith('-') || value.startsWith('+') ? value[0] : '';
  const digits = sign ? value.slice(1) : value;
  return `${sign}${digits.padStart(width - sign.length, '0')}`;
}

/** l10n_latam_document_type.py:36-37 `_is_doc_type_vendor`: only code 46. */
export function isDocTypeVendor(code: string | null | undefined): boolean {
  return code === VENDOR_DOCUMENT_CODE;
}

/** l10n_latam_document_type.py:39-40 `_is_doc_type_export`. */
export function isDocTypeExport(
  code: string | null | undefined,
  countryCode: string | null | undefined,
): boolean {
  return countryCode === 'CL' && EXPORT_DOCUMENT_CODES.includes(code ?? '');
}

/** l10n_latam_document_type.py:42-43 `_is_doc_type_electronic_ticket`. */
export function isDocTypeElectronicTicket(
  code: string | null | undefined,
  countryCode: string | null | undefined,
): boolean {
  return countryCode === 'CL' && TICKET_DOCUMENT_CODES.includes(code ?? '');
}
