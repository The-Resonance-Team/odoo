// Pure VAT helpers of Odoo 20's CIUS-RO export.
// Source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py
//   get_formatted_sector_ro :9-10
//   _has_vat               :13-14
//   _get_customer_vat      :17-23
// and the tax-scheme id expression used at :79 and :128
//   'VAT' if company_id[:2].isalpha() else 'NOT_EU_VAT'
//
// A partner is plain values here: the ORM recordset, its commercial-partner
// traversal and the additional-identifier JSON are the caller's.

/** The fields of a partner (commercial partner for the VAT) the export reads. */
export interface CiusroPartnerRef {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  /** res.partner.additional_identifiers, keyed by identifier type (RO_VAT, RO_EN). */
  readonly additionalIdentifiers?: Readonly<Record<string, string>> | null;
  readonly name?: string | null;
  readonly displayName?: string | null;
}

/** _get_additional_identifier (base res_partner.py:1700-1704): JSON lookup or null. */
export function additionalIdentifier(
  partner: CiusroPartnerRef,
  identifierType: string,
): string | null {
  return partner.additionalIdentifiers?.[identifierType] ?? null;
}

/**
 * _has_vat (account_edi_xml_ubl_ciusro.py:13-14): a VAT is usable only when it
 * is set and longer than one character.
 */
export function hasVat(vat: string | null | undefined): vat is string {
  return Boolean(vat && vat.length > 1);
}

/**
 * get_formatted_sector_ro (account_edi_xml_ubl_ciusro.py:9-10): the SPV sector
 * format is the upper-cased city without spaces.
 */
export function formatSectorRo(city: string): string {
  return city.toUpperCase().replaceAll(' ', '');
}

/**
 * Python's str.isalpha() on the two-character VAT prefix, as used at
 * account_edi_xml_ubl_ciusro.py:21 and :79. An empty prefix is not
 * alphabetic; one alphabetic character is enough, like Python.
 */
export function isAlphaPrefix(value: string): boolean {
  const prefix = [...value].slice(0, 2);
  return prefix.length > 0 && prefix.every((char) => /^\p{L}$/u.test(char));
}

/**
 * Tax scheme id at account_edi_xml_ubl_ciusro.py:79 and :128: 'VAT' for an
 * alphabetic country prefix, 'NOT_EU_VAT' otherwise.
 */
export function taxSchemeId(companyId: string): 'VAT' | 'NOT_EU_VAT' {
  return isAlphaPrefix(companyId) ? 'VAT' : 'NOT_EU_VAT';
}

/**
 * _get_customer_vat (account_edi_xml_ubl_ciusro.py:17-23): the customer VAT,
 * falling back on the RO_VAT additional identifier. A foreign VAT without an
 * alphabetic prefix gets its country code prefixed (EL for Greece) so the SPV
 * does not read it as a Romanian CUI.
 */
export function getCustomerVat(partner: CiusroPartnerRef): string | null {
  const vat = partner.vat || additionalIdentifier(partner, 'RO_VAT');
  const countryCode = partner.countryCode;
  if (vat && countryCode && countryCode !== 'RO' && !isAlphaPrefix(vat)) {
    return (countryCode === 'GR' ? 'EL' : countryCode) + vat;
  }
  return vat;
}
