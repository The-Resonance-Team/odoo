/**
 * Country constants projected from the l10n_cr data: the chart template sets
 * `account_fiscal_country_id` to `base.cr` (template_cr.py:17) and the only tax
 * group declares the same country (account.tax.group-cr.csv:2). The res.country
 * record itself belongs to the base data, not this addon.
 */
export const CR_COUNTRY_CODE = 'CR';
export const CR_FISCAL_COUNTRY_XMLID = 'base.cr';

/** True for Costa Rica's ISO alpha-2 code, case-insensitively; false for null or another country. */
export function isCostaRicaCountryCode(code: string | null | undefined): boolean {
  return code?.toUpperCase() === CR_COUNTRY_CODE;
}
