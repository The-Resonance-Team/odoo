/**
 * Country helpers for EU OSS, ported from Odoo 20 `l10n_eu_oss`.
 *
 * Odoo reads the `base.europe` country group. That group is exactly the 27 EU
 * member states (`odoo-old/odoo/addons/base/data/res_country_data.xml:1714-1723`),
 * named "European Union" despite its xml id.
 */

/** The `base.europe` country group: the 27 EU member states, in Odoo's order. */
export const EU_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
]);

/** Xml id of the country group Odoo reads. */
export const EUROPE_COUNTRY_GROUP_XML_ID = 'base.europe';

/**
 * `record.company_id.account_fiscal_country_id in european_countries`
 * (`res_config_settings.py:13-16`), also the filter of
 * `_map_all_eu_companies_taxes` (`res_company.py:20-21`).
 */
export function isEuropeanCountry(countryCode: string | null | undefined): boolean {
  return countryCode != null && EU_COUNTRY_CODES.has(countryCode);
}

/**
 * `_get_country_from_vat`: a two-letter VAT prefix that exactly matches a
 * `res.country` code wins, otherwise the fiscal country is used. Odoo's codes
 * are uppercase (`res_country.py:117-118`), so a lowercase VAT prefix does not
 * match.
 * Source: `res_company.py:229-240`.
 */
export function countryFromVat(
  vat: string | null | undefined,
  fiscalCountryCode: string,
  countryCodes: ReadonlySet<string>,
): string {
  const countryPrefix = /^[a-zA-Z]{2}/.exec(vat ?? '')?.[0] ?? '';
  if (countryPrefix && countryCodes.has(countryPrefix)) return countryPrefix;
  return fiscalCountryCode;
}

/**
 * `oss_countries = eu_countries - company.account_fiscal_country_id - multi_tax_reports_countries_fpos.country_id`.
 * Recordset subtraction keeps the order of `eu_countries`.
 * Source: `res_company.py:43-46`.
 */
export function ossDestinationCountries(
  euCountryCodes: Iterable<string>,
  fiscalCountryCode: string,
  foreignVatCountryCodes: Iterable<string> = [],
): string[] {
  const excluded = new Set([fiscalCountryCode, ...foreignVatCountryCodes]);
  return [...euCountryCodes].filter((countryCode) => !excluded.has(countryCode));
}

/** One company of a branch tree, ordered root first. */
export interface CompanyAncestor {
  readonly id: number;
  readonly vat: string | null | undefined;
}

/**
 * The company OSS taxes are instantiated on: the last (deepest) branch with a
 * tax id, else the root company. `company.parent_ids` is ordered root to self
 * and includes the company itself (`res_company.py:191-194`); an empty VAT
 * string is falsy in Odoo.
 * Source: `res_company.py:34`.
 */
export function ossCompany(
  ancestorsRootToSelf: readonly CompanyAncestor[],
  rootCompanyId: number,
): number {
  for (let index = ancestorsRootToSelf.length - 1; index >= 0; index -= 1) {
    if (ancestorsRootToSelf[index].vat) return ancestorsRootToSelf[index].id;
  }
  return rootCompanyId;
}
