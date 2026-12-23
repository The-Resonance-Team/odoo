// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py
//   _export_invoice_filename :25-27
//   _get_customization_id    :33-35

import { PINT_SG_CUSTOMIZATION_ID } from './constants';

export type PintSgProcessType = 'billing' | 'selfbilling';

/**
 * _export_invoice_filename (account_edi_xml_pint_sg.py:25-27): the move name
 * with its slashes replaced, suffixed with `_pint_sg.xml`.
 */
export function pintSgExportInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_pint_sg.xml`;
}

/**
 * _get_customization_id (account_edi_xml_pint_sg.py:33-35): only the billing
 * process has a PINT SG customization id; self-billing returns undefined
 * (Python None), so `_can_export_selfbilling` is false.
 */
export function pintSgCustomizationId(
  processType: PintSgProcessType = 'billing',
): string | undefined {
  return processType === 'billing' ? PINT_SG_CUSTOMIZATION_ID : undefined;
}
