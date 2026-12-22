// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py
//   _export_invoice_filename :23-25
//   _get_customization_id  :27-29

import { PINT_ANZ_CUSTOMIZATION_ID } from './constants';

export type PintAnzProcessType = 'billing' | 'selfbilling';

/**
 * _export_invoice_filename (account_edi_xml_pint_anz.py:23-25): the move name
 * with its slashes replaced, suffixed with `_pint_anz.xml`.
 */
export function pintAnzExportInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_pint_anz.xml`;
}

/**
 * _get_customization_id (account_edi_xml_pint_anz.py:27-29): only the billing
 * process has a PINT A-NZ customization id; self-billing returns undefined
 * (Python None).
 */
export function pintAnzCustomizationId(
  processType: PintAnzProcessType = 'billing',
): string | undefined {
  if (processType === 'billing') {
    return PINT_ANZ_CUSTOMIZATION_ID;
  }
  return undefined;
}
