/**
 * The `res.country.group` code the GCC localization keys on.
 *
 * `odoo-old/odoo/addons/base/data/res_country_data.xml` (the
 * `gulf_cooperation_council` record) defines the group with code `GCC` for
 * Saudi Arabia, the United Arab Emirates, Bahrain, Oman, Qatar and Kuwait.
 */
export const GCC_COUNTRY_GROUP_CODE = 'GCC';

/**
 * The `res.country` fields the GCC addon reads.
 *
 * `countryGroupCodes` is `country_group_codes`: the JSON list of the country
 * groups' codes (`odoo-old/odoo/addons/base/models/res_country.py:187-194`).
 * Odoo stores `['']` when a country has no group.
 */
export interface GccCountry {
  readonly countryGroupCodes: readonly string[];
}

/**
 * `res.company._compute_l10n_gcc_country_is_gcc`
 * (`odoo-old/addons/l10n_gcc_invoice/models/res_company.py:10-13`): true only
 * when the company has a country and that country belongs to the GCC group.
 * `null` models Odoo's unset `country_id`.
 */
export function isGccCountry(country: GccCountry | null | undefined): boolean {
  return country != null && country.countryGroupCodes.includes(GCC_COUNTRY_GROUP_CODE);
}
