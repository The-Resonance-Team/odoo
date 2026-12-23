// Source: odoo-old/addons/l10n_sg_ubl_pint/models/res_company.py:8-16
//
// The UEN field (l10n_sg_unique_entity_number) is related storage on the
// company partner and is not ported.

import { PINT_SG_PEPPOL_MODULE } from './constants';

/** The PINT SG Peppol document types (res_company.py:10-15). */
export const PINT_SG_DOCUMENT_TYPES: Readonly<Record<string, string>> = {
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:billing-1@sg-1::2.1':
    'SG PINT Invoice',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:billing-1@sg-1::2.1':
    'SG PINT CreditNote',
};

/**
 * _peppol_modules_document_types (res_company.py:8-16): register the two PINT
 * SG document types under l10n_sg_ubl_pint, keeping the other modules. Odoo
 * mutates the dict; this returns a copy.
 */
export function addPintSgDocumentTypes(
  documentTypes: Readonly<Record<string, Readonly<Record<string, string>>>>,
): Record<string, Record<string, string>> {
  const result: Record<string, Record<string, string>> = {};
  for (const [module, types] of Object.entries(documentTypes)) {
    result[module] = { ...types };
  }
  result[PINT_SG_PEPPOL_MODULE] = { ...PINT_SG_DOCUMENT_TYPES };
  return result;
}
