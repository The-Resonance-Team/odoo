// Pure port of the JP PINT constraint filtering of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py
//   _export_document_node_constraints :86-91

/**
 * _export_document_node_constraints (account_edi_xml_pint_jp.py:86-91): the
 * JP builder keeps the inherited constraints except the two CEN-EN16931 VAT
 * country-code checks. The value type stays generic: Odoo's constraint values
 * are messages, filtered for falsiness later by _export_document.
 */
export function exportJpDocumentNodeConstraints<T>(
  constraints: Readonly<Record<string, T>>,
): Record<string, T> {
  const result = { ...constraints };
  delete result['cen_en16931_supplier_vat_country_code'];
  delete result['cen_en16931_customer_vat_country_code'];
  return result;
}
