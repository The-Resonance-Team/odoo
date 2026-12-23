// Pure port of the JP PINT identifiers and export filename of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/account_edi_xml_pint_jp.py
//   _export_invoice_filename :23-25
//   _get_customization_id    :27-29

/** The `invoice_edi_format` key of res_partner.py:7 and the format name. */
export const PINT_JP_EDI_FORMAT = 'pint_jp';

/** The JP country code used by the format info and the legal entity. */
export const PINT_JP_COUNTRY_CODE = 'JP';

/** The Peppol PINT JP billing customization id (IBT-024). */
export const PINT_JP_CUSTOMIZATION_ID = 'urn:peppol:pint:billing-1@jp-1';

/** The business process type PINT JP forces (IBT-023). */
export const PINT_JP_PROFILE_ID = 'urn:peppol:bis:billing';

/**
 * _export_invoice_filename (account_edi_xml_pint_jp.py:23-25): every slash in
 * the move name is replaced and the file is suffixed with `_pint_jp.xml`.
 */
export function exportPintJpInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_pint_jp.xml`;
}

/**
 * _get_customization_id (account_edi_xml_pint_jp.py:27-29): only the billing
 * process has a JP customization; anything else (selfbilling) returns None.
 */
export function getPintJpCustomizationId(processType = 'billing'): string | undefined {
  return processType === 'billing' ? PINT_JP_CUSTOMIZATION_ID : undefined;
}
