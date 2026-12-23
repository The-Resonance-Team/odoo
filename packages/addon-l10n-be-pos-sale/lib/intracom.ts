/**
 * Shared Belgium/intracom values of the `l10n_be_pos_sale` port.
 *
 * Source: odoo-old/addons/l10n_be_pos_sale/models/pos_config.py:10-13 and
 * odoo-old/addons/l10n_be_pos_sale/static/src/js/PaymentScreen.js:28-41 (Odoo 20).
 */

/** `res.company.country_id.code` of Belgium (`base.be`); both checks compare it exactly. */
export const BE_COUNTRY_CODE = 'BE';

/**
 * Xmlid of the intra-community fiscal position the Belgian chart templates
 * define; `account.chart.template.ref(...)` resolves it in pos_config.py:11.
 */
export const BE_INTRACOM_FISCAL_POSITION_XMLID = 'fiscal_position_template_3';

/**
 * `country_id && country_id.code == 'BE'` (PaymentScreen.js:35-36) and
 * `self.env.company.country_code == 'BE'` (pos_config.py:10): a missing
 * country fails the check, and the comparison is case-sensitive.
 *
 * @param countryCode the country code, or null/undefined when no country is set
 */
export function isBelgianCountryCode(countryCode: string | null | undefined): boolean {
  return countryCode === BE_COUNTRY_CODE;
}
