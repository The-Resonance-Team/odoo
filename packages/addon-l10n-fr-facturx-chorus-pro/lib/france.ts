// Port of the France/DOM-TOM country code helper of Odoo 20.
// Source: odoo-old/addons/l10n_fr/models/res_company.py:22-26
//         odoo-old/addons/l10n_fr/models/res_company.py:17-20 and 28-31
//
// The Chorus Pro export reads this list from res.company to decide whether a
// party counts as French; the company record itself is not modelled.

/**
 * Every country code that can represent France: metropolitan France plus
 * DOM-TOM (res_company.py:22-26, verbatim and in source order).
 */
export const FRANCE_COUNTRY_CODES: readonly string[] = [
  'FR',
  'MF',
  'MQ',
  'NC',
  'PF',
  'RE',
  'GF',
  'GP',
  'TF',
  'BL',
  'PM',
  'YT',
  'WF',
];

/**
 * _get_france_country_codes (res_company.py:22-26): a fresh list on every
 * call, exactly as Odoo returns a new Python list that callers may mutate.
 */
export function getFranceCountryCodes(): string[] {
  return [...FRANCE_COUNTRY_CODES];
}

/**
 * The membership test used by _compute_is_france_country
 * (res_company.py:17-20), _is_accounting_unalterable (res_company.py:28-31)
 * and the Chorus Pro export checks (l10n_fr_facturx_chorus_pro
 * account_edi_xml_ubl_bis3.py:18,59,87). Odoo compares the stored country code
 * case-sensitively; this port does the same and treats a missing code as not
 * French.
 */
export function isFranceCountryCode(countryCode: string | null | undefined): boolean {
  return countryCode != null && FRANCE_COUNTRY_CODES.includes(countryCode);
}
