import { L10N_YT_MANIFEST } from './manifest';

/**
 * Mayotte's ISO 3166-1 alpha-2 code, upper-cased.
 *
 * l10n_yt declares `countries: ['yt']` (__manifest__.py:4). Odoo resolves
 * manifest country entries through `c.upper()` against `res.country.code`
 * (odoo/addons/base/models/ir_module.py:866-875), so the stored code is YT.
 */
export const L10N_YT_COUNTRY_CODE = L10N_YT_MANIFEST.countries[0].toUpperCase();

/**
 * Whether l10n_yt targets a company in the given country.
 *
 * Odoo only auto-installs a country-specific module when at least one company
 * is in one of the module's countries
 * (odoo/addons/base/models/ir_module.py:405-421), and country codes are
 * compared upper-cased (ir_module.py:866-875). The comparison is exact after
 * upper-casing: no trimming, and a missing code does not match.
 */
export function l10nYtAppliesToCountry(countryCode: string | null | undefined): boolean {
  return typeof countryCode === 'string' && countryCode.toUpperCase() === L10N_YT_COUNTRY_CODE;
}
