/**
 * Country helpers that treat Réunion as part of France.
 *
 * Source: `l10n_fr/models/res_company.py:17-31` and
 * `l10n_fr/models/res_partner.py:12-21` (Odoo 20). Réunion uses the French
 * fiscal localization, so its ISO code `RE` is one of the France/DOM-TOM
 * codes for accounting purposes.
 */

/**
 * `_get_france_country_codes` (res_company.py:22-26): France and DOM-TOM.
 * Membership is exact and case-sensitive, like the Python list containment;
 * `RE` is Réunion.
 */
export const FRANCE_COUNTRY_CODES = [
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
] as const;

export type FranceCountryCode = (typeof FRANCE_COUNTRY_CODES)[number];

/**
 * Country-code membership in `_get_france_country_codes`
 * (res_company.py:22-26). Backs `_compute_is_france_country`
 * (res_company.py:17-20) and `_compute_l10n_fr_is_french`
 * (res_partner.py:14-17). A null/missing country is false; lower-case `re`
 * is not `RE` and is false too.
 */
export function isFranceCountryCode(countryCode: string | null | undefined): boolean {
  return countryCode != null && (FRANCE_COUNTRY_CODES as readonly string[]).includes(countryCode);
}

/**
 * `_is_accounting_unalterable` (res_company.py:28-31): a company with neither
 * VAT nor country is alterable; otherwise it is unalterable exactly when its
 * country is one of the France/DOM-TOM codes. Odoo returns the country record
 * (truthy) instead of a boolean; the decision is the same.
 */
export function isAccountingUnalterable(args: {
  readonly countryCode: string | null | undefined;
  readonly hasVat: boolean;
}): boolean {
  if (!args.hasVat && !args.countryCode) return false;
  return Boolean(args.countryCode && isFranceCountryCode(args.countryCode));
}
