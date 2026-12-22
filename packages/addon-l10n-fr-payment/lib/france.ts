// Pure port of the France country helper that l10n_fr_payment reads.
//
// Source: odoo-old/addons/l10n_fr/models/res_company.py:12-26 (Odoo 20 @
// 67611077d3ee). The res.company field, its compute wiring and the ORM stay in
// the caller.

/**
 * `_get_france_country_codes` (l10n_fr/models/res_company.py:22-26): France
 * and DOM-TOM country codes, in Odoo's order.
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

/** A company and the country code its `country_id` resolves to. */
export interface CompanyRef {
  readonly id: number;
  /** `res.company.country_code`, related to `country_id.code`; null when unset. */
  readonly countryCode: string | null;
}

/**
 * `_compute_is_france_country` (l10n_fr/models/res_company.py:17-20): the
 * company's country code is one of France's codes. An unset country is not
 * France, and the comparison is exact (Odoo stores upper-case codes).
 */
export function isFranceCountry(countryCode: string | null | undefined): boolean {
  return countryCode != null && FRANCE_COUNTRY_CODES.includes(countryCode);
}
