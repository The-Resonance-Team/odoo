// Guyana (`gf`) chart template overrides.
//
// Source: odoo-old/addons/l10n_fr_account/models/template_gf.py:8-18
// (Odoo 20 @ 67611077d3ee). l10n_gf has no models/: it only makes the `gf`
// template available, and l10n_fr_account, one of its manifest dependencies,
// implements it as a child of the French company chart (`fr_comp`).

/** The chart template code; Odoo derives its country from it (`code.split('_')[0]`). */
export const GF_CHART_TEMPLATE_CODE = 'gf';

/** The template whose tax tags `gf` dereferences (`_deref_account_tags`). */
export const GF_ACCOUNT_TAG_TEMPLATE_CODE = 'fr_comp';

/** `_get_gf_template_data`'s dict, with Odoo's snake_case keys camel-cased. */
export interface GfChartTemplateData {
  /** Odoo `code_digits`: the string '6', not an int (template_gf.py:11). */
  codeDigits: string;
  /** Odoo `parent`: the French company chart template. */
  parent: string;
}

/** The frozen `_get_gf_template_data` result (template_gf.py:9-13). */
export const GF_CHART_TEMPLATE_DATA: Readonly<GfChartTemplateData> = Object.freeze({
  codeDigits: '6',
  parent: 'fr_comp',
});

/**
 * A fresh copy of `_get_gf_template_data`'s dict (template_gf.py:9-13).
 * Odoo builds and returns a new dict on every call.
 */
export function gfChartTemplateData(): GfChartTemplateData {
  return { ...GF_CHART_TEMPLATE_DATA };
}

/**
 * The template code `_deref_account_tags` uses for `templateCode`
 * (template_gf.py:15-18): `gf` is rewritten to `fr_comp` before `super()`,
 * every other code (including `gf`-prefixed ones) is passed through unchanged.
 */
export function gfAccountTagTemplateCode(templateCode: string): string {
  return templateCode === GF_CHART_TEMPLATE_CODE ? GF_ACCOUNT_TAG_TEMPLATE_CODE : templateCode;
}
