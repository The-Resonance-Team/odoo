// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py:29-31

/**
 * _export_invoice_filename (account_edi_xml_pint_ae.py:29-31): the invoice
 * name with slashes replaced, suffixed _pint_ae.xml.
 */
export function pintAeExportInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_pint_ae.xml`;
}
