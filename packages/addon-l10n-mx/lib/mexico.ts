// Mexico country constants and partner/company helpers.
//
// Source: odoo-old/addons/l10n_mx/models/template_mx.py (the 'mx' chart
// template and base.mx fiscal country) and odoo-old/odoo/tools/
// partner_identifiers.py (TIN_METADATA 'MX_RFC').
//
// RFC validation and its check digit are NOT in l10n_mx: the addon only
// declares the MX_RFC identifier metadata (a placeholder, no
// validation_function), and the CFDI/RFC constraints live in l10n_mx_edi,
// which is not part of the pinned source. They are recorded as out of scope
// in docs/diff/l10n-mx.md rather than re-implemented from outside Odoo.

/** ISO code of the country the MX chart uses for its fiscal country. */
export const MX_COUNTRY_CODE = 'MX';

/** Odoo xmlid of Mexico in base: `base.mx` (template_mx.py:34). */
export const MX_COUNTRY_XMLID = 'base.mx';

/** Chart template code that selects the Mexican data: `mx` (template_mx.py:10). */
export const MX_CHART_TEMPLATE_CODE = 'mx';

/**
 * RFC placeholder Odoo shows for Mexican partners
 * (odoo/tools/partner_identifiers.py, TIN_METADATA['MX_RFC']). It is a sample,
 * not a validation rule.
 */
export const MX_RFC_PLACEHOLDER = 'GODE561231GR8';

/** True when a country ISO code is Mexico. Odoo compares `code == 'MX'`. */
export function isMexicoCountryCode(code: string | null | undefined): boolean {
  return code === MX_COUNTRY_CODE;
}
