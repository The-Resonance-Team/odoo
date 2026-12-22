// Pure res.partner decisions of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/res_partner.py
//   _get_preferred_routing_identifier_vals :12-19
//   _get_edi_builder                       :21-25
//   _get_ubl_cii_formats_info              :27-31
//   _compute_is_company                    :33-42
// and odoo-old/odoo/tools/business_data.py
//   split_vat                              :34-70
//
// The partner recordsets and their fields are the caller's; these functions
// take plain values.

import {
  DEFAULT_UBL_CII_FORMATS_INFO,
  getEdiBuilderFormat,
  type EdiBuilderFormat,
  type UblCiiFormatsInfo,
} from '@odoo/addon-account-edi-ubl-cii';

export interface RoutingIdentifierVals {
  readonly scheme: string;
  readonly value: string;
}

export interface PreferredRoutingInput {
  readonly vals: RoutingIdentifierVals | null | undefined;
  readonly forceRecompute?: boolean;
  readonly countryCode?: string | null;
  readonly roEn?: string | null;
}

/**
 * _get_preferred_routing_identifier_vals (res_partner.py:12-19): Romania has
 * no dedicated RO_EN scheme, so a Romanian company registry number is exposed
 * under the RO_VAT Peppol scheme 9947 when nothing better was found.
 */
export function getPreferredRoutingIdentifierVals(
  input: PreferredRoutingInput,
): RoutingIdentifierVals | null {
  // Python treats an empty dict as absent.
  const vals = input.vals && Object.keys(input.vals).length > 0 ? input.vals : null;
  if (input.forceRecompute && !vals && input.countryCode === 'RO' && input.roEn) {
    return { scheme: '9947', value: input.roEn };
  }
  return vals;
}

/**
 * _get_edi_builder (res_partner.py:21-25): ciusro uses the CIUS-RO UBL
 * builder, every other format keeps the already-ported UBL/CII mapping.
 */
export function getCiusroEdiBuilder(
  invoiceEdiFormat: string,
): 'account.edi.xml.ubl_ro' | EdiBuilderFormat {
  if (invoiceEdiFormat === 'ciusro') {
    return 'account.edi.xml.ubl_ro';
  }
  return getEdiBuilderFormat(invoiceEdiFormat);
}

/**
 * _get_ubl_cii_formats_info (res_partner.py:27-31): the UBL/CII format table
 * plus ciusro for Romania.
 */
export function getCiusroUblFormatsInfo(): UblCiiFormatsInfo {
  return { ...DEFAULT_UBL_CII_FORMATS_INFO, ciusro: { countries: ['RO'] } };
}

// res.partner base check patterns (base/models/res_partner.py:2192-2193).
// Python's re.match anchors at the start, hence the leading ^.
export const RO_TIN1_NATURAL_PERSON = /^[1-9]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{6}/;
export const RO_TIN2_NATURAL_PERSON = /^9000\d{9}/;

/**
 * split_vat (odoo/tools/business_data.py:34-70) for Romania: clean separators,
 * upper-case, strip the RO prefix. stdnum normalization is skipped for RO by
 * Odoo itself (the country is in its excluded list).
 */
export function splitVatRo(vat: string): string {
  if (!vat || ['/', 'na', 'NA'].includes(vat)) {
    return '';
  }
  return vat.replace(/[ .-]/g, '').toUpperCase().replace(/^RO/, '');
}

export interface RoIsCompanyInput {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  /** stdnum's ro.vat.is_valid; the stdnum dependency is not ported. */
  readonly isValidVat: (vatNumber: string) => boolean;
}

/**
 * _compute_is_company RO branch (res_partner.py:33-42): a Romanian partner is
 * a company when its VAT is neither a natural-person TIN nor invalid. Returns
 * null for a non-Romanian partner, where Odoo's base compute applies.
 */
export function computeRoPartnerIsCompany(input: RoIsCompanyInput): boolean | null {
  if (!input.vat || input.countryCode !== 'RO') {
    return null;
  }
  const vatNumber = splitVatRo(input.vat);
  if (RO_TIN1_NATURAL_PERSON.test(vatNumber) || RO_TIN2_NATURAL_PERSON.test(vatNumber)) {
    return false;
  }
  return input.isValidVat(vatNumber);
}
