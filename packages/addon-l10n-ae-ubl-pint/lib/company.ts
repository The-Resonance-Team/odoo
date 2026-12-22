// Source: odoo-old/addons/l10n_ae_ubl_pint/models/res_company.py:12-38
//
// The registration identifier fields are related storage on the company
// partner (res_company.py:5-8) and are not ported.

import { AE_PINT_DOCUMENT_TYPES } from './constants';

/**
 * _peppol_modules_document_types override (res_company.py:12-38): register
 * the eight PINT AE document types (billing and self-billing invoices and
 * credit notes, each with a wildcard variant) under l10n_ae_ubl_pint.
 * Odoo mutates the dict, this returns a copy.
 */
export function addAePintDocumentTypes(
  documentTypes: Readonly<Record<string, Readonly<Record<string, string>>>>,
): Record<string, Record<string, string>> {
  const result: Record<string, Record<string, string>> = {};
  for (const [module, types] of Object.entries(documentTypes)) {
    result[module] = { ...types };
  }
  result.l10n_ae_ubl_pint = { ...AE_PINT_DOCUMENT_TYPES };
  return result;
}
