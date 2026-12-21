/**
 * Monaco chart-template decisions.
 *
 * Odoo 20 implements Monaco's chart in the French accounting module, not in
 * `l10n_mc`: `l10n_fr_account/models/template_mc.py` registers the `mc`
 * template as a child of the French company chart and reuses the French tax-tag
 * namespace. The `l10n_mc` addon itself ships no models or data at the pin.
 */

/** Odoo template code of the Monaco chart (`@template('mc')`). */
export const MC_TEMPLATE_CODE = 'mc';

/**
 * Parent chart template Monaco inherits from: `fr_comp`, the French company
 * accounting plan.
 */
export const MC_PARENT_TEMPLATE_CODE = 'fr_comp';

/**
 * The chart-template data Monaco contributes.
 *
 * Odoo returns a plain dict from `_get_mc_template_data`; the keys are kept in
 * their Odoo sense and renamed to the rewrite's camelCase convention.
 */
export interface McChartTemplateData {
  /** `code_digits`: account codes are padded to six digits. */
  readonly codeDigits: string;
  /** `parent`: the `fr_comp` data loads first and `mc` overrides it. */
  readonly parentTemplateCode: string;
}

/**
 * Port of `_get_mc_template_data`, the `@template('mc')` provider in
 * `l10n_fr_account/models/template_mc.py:9-15`: it returns
 * `{'code_digits': '6', 'parent': 'fr_comp'}`.
 *
 * `parent` is merged by `_get_chart_template_data`
 * (`account/models/chart_template.py:855-886`): the parent's values are read
 * first and the child's later values win per field.
 */
export function mcChartTemplateData(): McChartTemplateData {
  return {
    codeDigits: '6',
    parentTemplateCode: MC_PARENT_TEMPLATE_CODE,
  };
}

/**
 * Port of the template-code rewrite at the start of `_deref_account_tags` in
 * `l10n_fr_account/models/template_mc.py:17-21`: the `mc` template is
 * dereferenced as `fr_comp`, and every other code is passed through unchanged
 * (the `super()` call on line 21).
 *
 * The rest of `_deref_account_tags`
 * (`account/models/chart_template.py:1337-1344`) maps each tax
 * repartition-line tag name to a database `account.account.tag` id through
 * `_get_tag_mapper`; that lookup needs the account tags loaded in a database,
 * so it is not part of this pure port.
 */
export function mcDerefAccountTagsTemplate(templateCode: string): string {
  return templateCode === MC_TEMPLATE_CODE ? MC_PARENT_TEMPLATE_CODE : templateCode;
}
