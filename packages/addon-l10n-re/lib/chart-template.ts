/**
 * Chart-template alias and selection decisions of the Réunion localization.
 *
 * Source: `l10n_fr_account/models/template_re.py:8-18` and
 * `account/models/chart_template.py:41-54,1279-1285,152-156` (Odoo 20).
 * `l10n_re` itself registers no template; the Réunion template lives in its
 * French dependency and is a child of the company accounting plan `fr_comp`.
 */

export const RE_TEMPLATE_CODE = 're';
export const RE_PARENT_TEMPLATE_CODE = 'fr_comp';
/** Account codes are padded to six digits (`code_digits`). */
export const RE_CODE_DIGITS = '6';

export interface ReTemplateData {
  readonly codeDigits: string;
  /** Template whose data is merged before the Réunion template's own. */
  readonly parent: string;
}

/**
 * `_get_re_template_data` (template_re.py:8-13): the Réunion template has no
 * data of its own beyond six-digit account codes and the `fr_comp` parent.
 */
export function reTemplateData(): ReTemplateData {
  return { codeDigits: RE_CODE_DIGITS, parent: RE_PARENT_TEMPLATE_CODE };
}

/**
 * `_deref_account_tags` override (template_re.py:15-18): tax tags of the
 * Réunion template are dereferenced with the French company template's country
 * tag mapper, so the template code becomes `fr_comp` before the base
 * implementation runs. The tag mapper itself is database-bound (it searches
 * `account.account.tag`) and is not ported.
 */
export function derefAccountTagsTemplateCode(templateCode: string): string {
  return templateCode === RE_TEMPLATE_CODE ? RE_PARENT_TEMPLATE_CODE : templateCode;
}

/**
 * Parent chain merged by the loader, following `_get_parent_template`
 * (chart_template.py:1279-1285): each known template is appended and the walk
 * continues with its `parent` until a code is unknown or has no parent.
 */
export function parentTemplateChain(
  mapping: Readonly<Record<string, { readonly parent?: string | null } | undefined>>,
  code: string,
): readonly string[] {
  const chain: string[] = [];
  let current: string | null | undefined = code;
  while (current && mapping[current]) {
    chain.push(current);
    current = mapping[current]?.parent ?? null;
  }
  return chain;
}

/**
 * Country-to-template fallback transcribed from
 * `CHART_TEMPLATE_COUNTRY_FALLBACK` (chart_template.py:41-54). Keys are
 * lower-case country codes because `_select_chart_template`
 * (chart_template.py:152-156) looks up `country.code.lower()`. French
 * DROM-COM territories use the French plan; `re` is the Réunion entry. The
 * other entries are copied shared data, not this package's behavior.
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
 * The fallback template country for a country code, or null when the country
 * has no entry. `_select_chart_template` (chart_template.py:152-156) refs
 * `base.<fallback>` and keeps the original country when that record is
 * missing; base country data is not modelled here, so only the lookup is
 * returned.
 */
export function chartTemplateCountryFallback(
  countryCode: string | null | undefined,
): string | null {
  if (!countryCode) return null;
  return CHART_TEMPLATE_COUNTRY_FALLBACK[countryCode.toLowerCase()] ?? null;
}

/**
 * The country code used for template selection: the fallback when one exists,
 * otherwise the input unchanged (chart_template.py:152-156). For Réunion
 * (`RE`) this is `fr`.
 */
export function chartTemplateSelectionCountry(countryCode: string): string {
  return chartTemplateCountryFallback(countryCode) ?? countryCode;
}
