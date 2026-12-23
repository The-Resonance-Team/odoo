// Pure ports of the JP PINT partner format decisions of Odoo 20.
// Source: odoo-old/addons/l10n_jp_ubl_pint/models/res_partner.py
//   _get_edi_builder          :9-13
//   _get_ubl_cii_formats_info :15-19

import {
  getEdiBuilderFormat,
  type EdiBuilderFormat,
  type UblCiiFormatInfo,
  type UblCiiFormatsInfo,
} from '@odoo/addon-account-edi-ubl-cii';

import { PINT_JP_COUNTRY_CODE, PINT_JP_EDI_FORMAT } from './pint-jp';

export type PintJpEdiBuilderFormat = 'account.edi.xml.pint_jp' | EdiBuilderFormat;

/**
 * _get_edi_builder (res_partner.py:9-13): the JP format maps to the JP PINT
 * builder; every other format keeps the base mapping.
 */
export function getPintJpEdiBuilderFormat(invoiceEdiFormat: string): PintJpEdiBuilderFormat {
  if (invoiceEdiFormat === PINT_JP_EDI_FORMAT) {
    return 'account.edi.xml.pint_jp';
  }
  return getEdiBuilderFormat(invoiceEdiFormat);
}

/** The JP entry _get_ubl_cii_formats_info adds (res_partner.py:18). */
export const PINT_JP_FORMAT_INFO: UblCiiFormatInfo = {
  countries: [PINT_JP_COUNTRY_CODE],
  onPeppol: true,
};

/**
 * _get_ubl_cii_formats_info (res_partner.py:15-19): the inherited format map
 * plus the JP PINT entry, which is Peppol-enabled for Japanese partners.
 */
export function getPintJpUblCiiFormatsInfo(info: UblCiiFormatsInfo): UblCiiFormatsInfo {
  return { ...info, [PINT_JP_EDI_FORMAT]: PINT_JP_FORMAT_INFO };
}
