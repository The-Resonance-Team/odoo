// Chile LATAM document types (l10n_latam.document.type).
//
// Provenance: odoo-old (Odoo 20 @67611077d3ee)
// addons/l10n_cl/data/l10n_latam.document.type.csv, all 58 rows, generated
// into document-types.json by generate/bundle.ts. Behavior is ported from
// addons/l10n_cl/models/l10n_latam_document_type.py.
//
// The base module (l10n_latam_invoice_document) owns the model itself; this
// package only carries the Chile rows and the Chile overrides as pure
// functions over a document type's values.
import rawDocumentTypes from './document-types.json';
import type { ClTranslatedText } from './i18n';

export interface ClDocumentTypeRow {
  readonly xmlid: string;
  readonly sequence: number;
  /** The SII code, a string: '33', '46', '110', 'CHQ', ... */
  readonly code: string;
  readonly name: ClTranslatedText | null;
  readonly reportName: ClTranslatedText | null;
  /** 'invoice', 'invoice_in', 'credit_note', 'debit_note', 'stock_picking' or null. */
  readonly internalType: string | null;
  /** The prefix used to build document numbers, e.g. 'FAC'. */
  readonly docCodePrefix: string | null;
  readonly countryCode: string | null;
  /** `l10n_cl_active`: included in Chilean invoicing. */
  readonly l10nClActive: boolean;
  readonly active: boolean;
}

const source = rawDocumentTypes as {
  provenance: Record<string, unknown>;
  rows: readonly ClDocumentTypeRow[];
};

export const CL_DOCUMENT_TYPE_PROVENANCE = source.provenance;
export const CL_DOCUMENT_TYPES: readonly ClDocumentTypeRow[] = source.rows;

const byXmlid = new Map(CL_DOCUMENT_TYPES.map((row) => [row.xmlid, row]));

export function clDocumentTypeByXmlid(xmlid: string): ClDocumentTypeRow | undefined {
  return byXmlid.get(xmlid);
}

/** All rows with an SII code, in CSV order (a code is unique in the Chile CSV, but Odoo searches by domain). */
export function clDocumentTypesByCode(code: string): readonly ClDocumentTypeRow[] {
  return CL_DOCUMENT_TYPES.filter((row) => row.code === code);
}

/**
 * `_format_document_number` (l10n_latam_document_type.py:22-34): a Chile
 * document number is left padded to 6 digits. An empty number stays falsy
 * (Odoo returns False). The source's non-CL branch calls the base
 * implementation, which returns the number unchanged
 * (l10n_latam_invoice_document/models/l10n_latam_document_type.py:29-36), so
 * that is what this port does too.
 */
export function formatDocumentNumber(
  documentNumber: string | null | undefined,
  countryCode: string | null | undefined,
): string | null {
  if (countryCode !== 'CL') {
    return documentNumber ?? null;
  }
  if (!documentNumber) {
    return null;
  }
  return documentNumber.padStart(6, '0');
}

/**
 * `_is_doc_type_vendor` (l10n_latam_document_type.py:36-37): only the
 * electronic purchase invoice (code 46) is a vendor document.
 */
export function isDocTypeVendor(code: string | null | undefined): boolean {
  return code === '46';
}

/**
 * `_is_doc_type_export` (l10n_latam_document_type.py:39-40): export invoices
 * 110/111/112 of a Chile document type.
 */
export function isDocTypeExport(
  code: string | null | undefined,
  countryCode: string | null | undefined,
): boolean {
  return (code === '110' || code === '111' || code === '112') && countryCode === 'CL';
}

/**
 * `_is_doc_type_electronic_ticket` (l10n_latam_document_type.py:42-43):
 * receipts 39/41 of a Chile document type.
 */
export function isDocTypeElectronicTicket(
  code: string | null | undefined,
  countryCode: string | null | undefined,
): boolean {
  return (code === '39' || code === '41') && countryCode === 'CL';
}
