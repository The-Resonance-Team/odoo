// Source: odoo-old/addons/l10n_sg_ubl_pint/models/res_partner.py:10-20

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getEdiBuilderFormat,
  type EdiBuilderFormat,
  type UblCiiFormatsInfo,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_SG_BUILDER, PINT_SG_EDI_FORMAT } from './constants';

export type PintSgEdiBuilderFormat = typeof PINT_SG_BUILDER | EdiBuilderFormat;

/**
 * _get_edi_builder (res_partner.py:10-14): the pint_sg format uses the PINT SG
 * builder; every other format keeps the UBL/CII builder.
 */
export function pintSgEdiBuilderFormat(invoiceEdiFormat: string): PintSgEdiBuilderFormat {
  if (invoiceEdiFormat === PINT_SG_EDI_FORMAT) {
    return PINT_SG_BUILDER;
  }
  return getEdiBuilderFormat(invoiceEdiFormat);
}

/**
 * _get_ubl_cii_formats_info (res_partner.py:16-20): the base map plus pint_sg
 * for SG, on Peppol, with sequence 90 so it has priority over the UBL SG
 * format of account_edi_ubl_cii. Odoo mutates the map; this returns a copy.
 */
export function pintSgFormatsInfo(
  baseInfo: UblCiiFormatsInfo = DEFAULT_UBL_CII_FORMATS_INFO,
): UblCiiFormatsInfo {
  return {
    ...baseInfo,
    [PINT_SG_EDI_FORMAT]: { countries: ['SG'], onPeppol: true, sequence: 90 },
  };
}
