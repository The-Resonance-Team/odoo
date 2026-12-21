/**
 * The `mq` chart template and the French parent chain it inherits.
 *
 * l10n_mq itself only declares a country (l10n_mq/__manifest__.py:4). The
 * template named after it lives in l10n_fr_account, the module l10n_mq
 * depends on, and reuses the French chart:
 *
 * - `mq` adds `code_digits` 6 and `parent` `fr_comp`
 *   (l10n_fr_account/models/template_mq.py:8-13).
 * - `fr_comp` is itself a child of `fr` (template_fr_comp.py:8-15).
 * - Both French templates set the company fiscal country to `base.fr`
 *   (template_fr_comp.py:17-21, template_fr.py:17-21).
 */

/** `_get_mq_template_data` template code (template_mq.py:8). */
export const MQ_TEMPLATE_CODE = 'mq';

/** The template `mq` inherits from (template_mq.py:12). */
export const MQ_TEMPLATE_PARENT = 'fr_comp';

/** `code_digits` as Odoo returns it (template_mq.py:11). */
export const MQ_CODE_DIGITS = '6';

/** The `parent` links of the MQ chart in the pinned tree. */
export const MQ_TEMPLATE_PARENTS: Readonly<Record<string, string | null>> = {
  mq: 'fr_comp',
  fr_comp: 'fr',
  fr: null,
};

/** The `template_data` keys `mq` contributes (template_mq.py:10-13). */
export interface MqChartTemplateData {
  /** `code_digits`, kept as Odoo returns it (a string). */
  readonly codeDigits: string;
  /** `parent`. */
  readonly parent: string;
}

/** `_get_mq_template_data` (l10n_fr_account/models/template_mq.py:8-13). */
export function mqChartTemplateData(): MqChartTemplateData {
  return { codeDigits: MQ_CODE_DIGITS, parent: MQ_TEMPLATE_PARENT };
}

/**
 * `_get_parent_template` (account/models/chart_template.py:1279-1285): walk
 * `parent` links while the mapping knows the code, starting with the code
 * itself. For `mq`: mq -> fr_comp -> fr -> no parent.
 */
export function parentTemplateChain(
  templateCode: string,
  parents: Readonly<Record<string, string | null | undefined>> = MQ_TEMPLATE_PARENTS,
): readonly string[] {
  const chain: string[] = [];
  let code: string | null | undefined = templateCode;
  while (code && parents[code] !== undefined) {
    chain.push(code);
    code = parents[code];
  }
  return chain;
}

/** `parentTemplateChain('mq')` = ['mq', 'fr_comp', 'fr']. */
export function mqParentTemplateChain(): readonly string[] {
  return parentTemplateChain(MQ_TEMPLATE_CODE);
}

/**
 * The template whose country resolves the tax tags (`_deref_account_tags`,
 * template_mq.py:15-18): `mq` has no tag data of its own and the French tags
 * are registered for France, so it maps onto `fr_comp`. Every other code is
 * returned unchanged.
 */
export function accountTagTemplateCode(templateCode: string): string {
  return templateCode === MQ_TEMPLATE_CODE ? MQ_TEMPLATE_PARENT : templateCode;
}

/** The company fiscal country an MQ chart ends up with. */
export interface MqFiscalCountry {
  /** The res.country xmlid the French parent templates set. */
  readonly xmlid: string;
  readonly code: string;
}

/**
 * `account_fiscal_country_id` is never set by the `mq` template itself: the
 * `fr_comp` and `fr` parents both set it to `base.fr` (template_fr_comp.py:21,
 * template_fr.py:21). A Martinique company therefore keeps country MQ while
 * its accounting fiscal country is France.
 */
export function mqFiscalCountry(): MqFiscalCountry {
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
  const { active = true, codeDigits = MQ_CODE_DIGITS } = options;
  return active ? code.padEnd(Number(codeDigits), '0') : code;
}
