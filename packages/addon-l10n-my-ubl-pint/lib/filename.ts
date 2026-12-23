// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py
//   _export_invoice_filename :15-17
//   _get_customization_id    :51-53

import { PINT_MY_CUSTOMIZATION_ID } from './constants';

export type PintMyProcessType = 'billing' | 'selfbilling';

/**
 * _export_invoice_filename (account_edi_xml_pint_my.py:15-17): the move name
 * with its slashes replaced, suffixed with `_pint_my.xml`.
 */
export function pintMyExportInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_pint_my.xml`;
}

/**
 * _get_customization_id (account_edi_xml_pint_my.py:51-53): only the billing
 * process has a PINT MY customization id; self-billing returns undefined
 * (Python None).
 */
export function pintMyCustomizationId(
  processType: PintMyProcessType = 'billing',
): string | undefined {
  if (processType === 'billing') {
    return PINT_MY_CUSTOMIZATION_ID;
  }
  return undefined;
}
