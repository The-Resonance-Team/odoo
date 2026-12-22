// Source: odoo-old/addons/l10n_anz_ubl_pint/models/res_partner.py:10-20

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getEdiBuilderFormat,
  type EdiBuilderFormat,
  type UblCiiFormatsInfo,
} from '@odoo/addon-account-edi-ubl-cii';

export type PintAnzEdiBuilderFormat = 'account.edi.xml.pint_anz' | EdiBuilderFormat;

/**
 * _get_edi_builder (res_partner.py:10-14): the pint_anz format uses the PINT
 * A-NZ builder; every other format keeps the UBL/CII builder.
 */
export function pintAnzEdiBuilderFormat(invoiceEdiFormat: string): PintAnzEdiBuilderFormat {
  if (invoiceEdiFormat === 'pint_anz') {
    return 'account.edi.xml.pint_anz';
  }
  return getEdiBuilderFormat(invoiceEdiFormat);
}

/**
 * _get_ubl_cii_formats_info (res_partner.py:16-20): the base map plus pint_anz
 * for AU and NZ, on Peppol, sequence 90 so it wins over ubl_a_nz (sequence
 * 100) in both countries. Odoo mutates the map; this returns a copy.
 */
export function pintAnzFormatsInfo(
  baseInfo: UblCiiFormatsInfo = DEFAULT_UBL_CII_FORMATS_INFO,
): UblCiiFormatsInfo {
  return {
    ...baseInfo,
    pint_anz: { countries: ['AU', 'NZ'], onPeppol: true, sequence: 90 },
  };
}
