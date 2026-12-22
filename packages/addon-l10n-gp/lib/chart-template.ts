/**
 * The `gp` chart template, the French parent chain it inherits and the
 * country fallback that selects it.
 *
 * l10n_gp itself only declares a country (l10n_gp/__manifest__.py:4). The
 * template named after it lives in l10n_fr_account, the module l10n_gp
 * depends on, and reuses the French chart:
 *
 * - `gp` adds `code_digits` 6 and `parent` `fr_comp`
 *   (l10n_fr_account/models/template_gp.py:8-13).
 * - `fr_comp` is itself a child of `fr` (template_fr_comp.py:8-15).
 * - Both French templates set the company fiscal country to `base.fr`
 *   (template_fr_comp.py:17-21, template_fr.py:17-21).
 * - Chart selection maps the country code `GP` to the French template
 *   (account/models/chart_template.py:41-54, used at :150-156).
 */

/** `_get_gp_template_data` template code (template_gp.py:8). */
export const GP_TEMPLATE_CODE = 'gp';

/** The template `gp` inherits from (template_gp.py:12). */
export const GP_TEMPLATE_PARENT = 'fr_comp';

/** `code_digits` as Odoo returns it (template_gp.py:11). */
export const GP_CODE_DIGITS = '6';

/** The `parent` links of the GP chart in the pinned tree. */
export const GP_TEMPLATE_PARENTS: Readonly<Record<string, string | null>> = {
  gp: 'fr_comp',
  fr_comp: 'fr',
  fr: null,
};

/** The `template_data` keys `gp` contributes (template_gp.py:10-13). */
export interface GpChartTemplateData {
  /** `code_digits`, kept as Odoo returns it (a string). */
  readonly codeDigits: string;
  /** `parent`. */
  readonly parent: string;
}

/** `_get_gp_template_data` (l10n_fr_account/models/template_gp.py:8-13). */
export function gpChartTemplateData(): GpChartTemplateData {
  return { codeDigits: GP_CODE_DIGITS, parent: GP_TEMPLATE_PARENT };
}

/**
 * `_get_parent_template` (account/models/chart_template.py:1279-1285): walk
 * `parent` links while the mapping knows the code, starting with the code
 * itself. For `gp`: gp -> fr_comp -> fr -> no parent.
 */
export function parentTemplateChain(
  templateCode: string,
  parents: Readonly<Record<string, string | null | undefined>> = GP_TEMPLATE_PARENTS,
): readonly string[] {
  const chain: string[] = [];
  let code: string | null | undefined = templateCode;
  while (code && parents[code] !== undefined) {
    chain.push(code);
    code = parents[code];
  }
  return chain;
}

/** `parentTemplateChain('gp')` = ['gp', 'fr_comp', 'fr']. */
export function gpParentTemplateChain(): readonly string[] {
  return parentTemplateChain(GP_TEMPLATE_CODE);
}

/**
 * The template whose country resolves the tax tags (`_deref_account_tags`,
 * template_gp.py:15-18): `gp` has no tag data of its own and the French tags
 * are registered for France, so it maps onto `fr_comp`. Every other code is
 * returned unchanged.
 */
export function accountTagTemplateCode(templateCode: string): string {
  return templateCode === GP_TEMPLATE_CODE ? GP_TEMPLATE_PARENT : templateCode;
}

/** The company fiscal country a GP chart ends up with. */
export interface GpFiscalCountry {
  /** The res.country xmlid the French parent templates set. */
  readonly xmlid: string;
  readonly code: string;
}

/**
 * `account_fiscal_country_id` is never set by the `gp` template itself: the
 * `fr_comp` and `fr` parents both set it to `base.fr` (template_fr_comp.py:21,
 * template_fr.py:21). A Guadeloupe company therefore keeps country GP while
 * its accounting fiscal country is France.
 */
export function gpFiscalCountry(): GpFiscalCountry {
  return { xmlid: 'base.fr', code: 'FR' };
}

/**
 * Account-code padding of the chart template (`_pre_load_data`,
 * account/models/chart_template.py:548-553 and :461-462): an active code is
 * left-aligned and zero-filled to `code_digits`; inactive codes are left
 * untouched to avoid collisions between parent accounts.
 */
export function padTemplateAccountCode(
  code: string,
  options: { readonly active?: boolean; readonly codeDigits?: string } = {},
): string {
  const { active = true, codeDigits = GP_CODE_DIGITS } = options;
  return active ? code.padEnd(Number(codeDigits), '0') : code;
}

/**
 * `CHART_TEMPLATE_COUNTRY_FALLBACK` (account/models/chart_template.py:41-54):
 * territories without their own fiscal localization use their parent
 * country's template. The French DROM-COM entries all point at `fr`; `gp` is
 * the one this package owns and the rest is copied shared data.
 */
export const CHART_TEMPLATE_COUNTRY_FALLBACK: Readonly<Record<string, string>> = {
  gp: 'fr',
  mq: 'fr',
  re: 'fr',
  gf: 'fr',
  yt: 'fr',
  bl: 'fr',
  mf: 'fr',
  pm: 'fr',
  pf: 'fr',
  wf: 'fr',
  tf: 'fr',
  nc: 'fr',
};

/**
 * `_select_chart_template` (account/models/chart_template.py:150-156): the
 * country code is lowercased before the fallback lookup; a missing entry
 * keeps the original country. Returns the fallback template's country code,
 * or null when the country has no entry.
 */
export function chartTemplateCountryFallback(
  countryCode: string | null | undefined,
): string | null {
  if (!countryCode) return null;
  return CHART_TEMPLATE_COUNTRY_FALLBACK[countryCode.toLowerCase()] ?? null;
}
