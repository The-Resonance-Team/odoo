// Source: odoo-old/addons/l10n_my_ubl_pint/models/res_partner.py:18-28

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getEdiBuilderFormat,
  type EdiBuilderFormat,
  type UblCiiFormatsInfo,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_MY_BUILDER, PINT_MY_EDI_FORMAT } from './constants';

export type PintMyEdiBuilderFormat = typeof PINT_MY_BUILDER | EdiBuilderFormat;

/**
 * _get_edi_builder (res_partner.py:18-22): the pint_my format uses the PINT MY
 * builder; every other format keeps the UBL/CII builder.
 */
export function pintMyEdiBuilderFormat(invoiceEdiFormat: string): PintMyEdiBuilderFormat {
  if (invoiceEdiFormat === PINT_MY_EDI_FORMAT) {
    return PINT_MY_BUILDER;
  }
  return getEdiBuilderFormat(invoiceEdiFormat);
}

/**
 * _get_ubl_cii_formats_info (res_partner.py:24-28): the base map plus pint_my
 * for MY, on Peppol with no explicit sequence (Odoo's default 100). Odoo
 * mutates the map; this returns a copy.
 */
export function pintMyFormatsInfo(
  baseInfo: UblCiiFormatsInfo = DEFAULT_UBL_CII_FORMATS_INFO,
): UblCiiFormatsInfo {
  return {
    ...baseInfo,
    [PINT_MY_EDI_FORMAT]: { countries: ['MY'], onPeppol: true },
  };
}
