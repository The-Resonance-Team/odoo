// Source: odoo-old/addons/l10n_ae_ubl_pint/models/res_partner.py:50-60
//
// The format fields themselves are storage and are not ported; these are the
// two decisions of the builder and format-info overrides.

import type { UblCiiFormatInfo, UblCiiFormatsInfo } from '@odoo/addon-account-edi-ubl-cii';

/**
 * _get_edi_builder override (res_partner.py:50-54): pint_ae selects the PINT
 * AE builder, any other format the parent's.
 */
export function getAeEdiBuilder(
  invoiceEdiFormat: string | null | undefined,
  baseBuilder: string,
): string {
  return invoiceEdiFormat === 'pint_ae' ? 'account.edi.xml.pint_ae' : baseBuilder;
}

/**
 * _get_ubl_cii_formats_info override (res_partner.py:56-60): pint_ae is added
 * for AE, on Peppol, without a sequence. Odoo mutates the map, this returns a
 * copy.
 */
export function getAeFormatsInfo(baseFormatsInfo: UblCiiFormatsInfo): UblCiiFormatsInfo {
  return {
    ...baseFormatsInfo,
    pint_ae: { countries: ['AE'], onPeppol: true },
  };
}

export type { UblCiiFormatInfo };
