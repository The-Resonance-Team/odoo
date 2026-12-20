// Pure port of the Peru LATAM document type data of l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/account_move.py:6-9 and
// addons/l10n_pe/data/l10n_latam_document_type_data.xml
// (Odoo 20 @ 67611077d3ee). The 60 document type records live in the
// generated bundle; this module is the small lookup surface.

import { PE_DOCUMENT_TYPES, type PeDocumentTypeBundleRow } from './bundle';

/**
 * `PE_DOC_SUBTYPES` (account_move.py:6-9): the e-invoice and e-boleta
 * document families (invoice/credit note/debit note). Odoo writes the xmlids
 * with their `l10n_pe.` module prefix; the prefix is implicit here, matching
 * the bundle's module-local xmlids.
 */
export const PE_DOC_SUBTYPES: readonly (readonly string[])[] = [
  ['document_type01', 'document_type07', 'document_type08'], // e-invoice
  ['document_type02', 'document_type07b', 'document_type08b'], // e-boleta
];

/** The PE_DOC_SUBTYPES family containing a document type, or null. */
export function peDocSubtypeGroup(xmlid: string | null): readonly string[] | null {
  if (!xmlid) return null;
  return PE_DOC_SUBTYPES.find((group) => group.includes(xmlid)) ?? null;
}

/** One document type by module-local xmlid, or null. */
export function peDocumentType(xmlid: string): PeDocumentTypeBundleRow | null {
  return PE_DOCUMENT_TYPES.find((row) => row.xmlid === xmlid) ?? null;
}

/** Document types sharing a SUNAT code (07 and 08 each have two rows). */
export function peDocumentTypesByCode(code: string): readonly PeDocumentTypeBundleRow[] {
  return PE_DOCUMENT_TYPES.filter((row) => row.code === code);
}
