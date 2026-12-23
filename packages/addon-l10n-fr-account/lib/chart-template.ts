/**
 * Chart-template data of l10n_fr_account as pure values.
 *
 * Sources: odoo-old/addons/l10n_fr_account/models/template_fr.py:9-62,
 * template_fr_asso.py:8-42, template_fr_comp.py:8-149, and the child templates
 * template_mc.py, template_gf.py, template_gp.py, template_mq.py,
 * template_re.py and template_yt.py.
 *
 * Odoo applies these mappings through `account.chart.template`; this package
 * only exposes the mapping. Keys are the Odoo field names verbatim. A `ref`
 * value names the target model and the xmlid of the template record it points
 * to; resolving the xmlid is the caller's / the ledger's job.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type FrTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type FrTemplateValue =
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'ref'; readonly model: FrTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type FrTemplateFields = Readonly<Record<string, FrTemplateValue>>;

/** `@template(code)` data: the template's own header fields. */
export interface FrChartTemplate {
  readonly code: string;
  /** English msgid of the template name; null when the template sets no name. */
  readonly name: string | null;
  readonly parent: string | null;
  readonly visible: boolean | null;
  readonly sequence: number | null;
  /** `code_digits`: an int in fr/fr_asso/fr_comp; the child templates use '6'. */
  readonly codeDigits: number | string;
}

/** `_get_fr_template_data` (template_fr.py:9-15). */
export const FR_TEMPLATE: FrChartTemplate = {
  code: 'fr',
  name: 'General accounting plan',
  parent: null,
  visible: false,
  sequence: null,
  codeDigits: 6,
};

/** `_get_fr_asso_template_data` (template_fr_asso.py:8-14). */
export const FR_ASSO_TEMPLATE: FrChartTemplate = {
  code: 'fr_asso',
  name: 'Associations accounting plan',
  parent: 'fr',
  visible: null,
  sequence: null,
  codeDigits: 6,
};

/** `_get_fr_comp_template_data` (template_fr_comp.py:8-15). */
export const FR_COMP_TEMPLATE: FrChartTemplate = {
  code: 'fr_comp',
  name: 'Companies accounting plan',
  parent: 'fr',
  visible: null,
  sequence: 0,
  codeDigits: 6,
};

/**
 * The templates that delegate to `fr_comp`: Monaco, Guyana, Guadeloupe,
 * Martinique, Reunion and Mayotte. Each declares `parent: 'fr_comp'` and
 * `code_digits: '6'` (template_mc.py:9-14, template_gf.py, template_gp.py,
 * template_mq.py, template_re.py, template_yt.py).
 */
export const FR_CHILD_TEMPLATE_CODES = ['mc', 'gf', 'gp', 'mq', 're', 'yt'] as const;

export type FrChildTemplateCode = (typeof FR_CHILD_TEMPLATE_CODES)[number];

/** `@template(code)` data of every child template. */
export const FR_CHILD_TEMPLATES: Readonly<Record<FrChildTemplateCode, FrChartTemplate>> =
  Object.fromEntries(
    FR_CHILD_TEMPLATE_CODES.map((code) => [
      code,
      {
        code,
        name: null,
        parent: 'fr_comp',
        visible: null,
        sequence: null,
        codeDigits: '6',
      },
    ]),
  ) as Readonly<Record<FrChildTemplateCode, FrChartTemplate>>;

/**
 * `_deref_account_tags` (template_mc.py:16-19 and the same override in the
 * other child templates): a child template resolves its account tags through
 * fr_comp. Every other template code is returned unchanged.
 */
export function derefAccountTagsTemplateCode(templateCode: string): string {
  return (FR_CHILD_TEMPLATE_CODES as readonly string[]).includes(templateCode)
    ? 'fr_comp'
    : templateCode;
}

const ref = (model: FrTemplateRefModel, xmlid: string): FrTemplateValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const literal = (value: string | number | boolean): FrTemplateValue => ({ kind: 'literal', value });

/** `_get_fr_account_journal` (template_fr.py:39-44). */
export const FR_JOURNAL_DEFAULTS: Readonly<Record<string, FrTemplateFields>> = {
  sale: { refund_sequence: literal(true) },
  purchase: { refund_sequence: literal(true) },
};

/** `_get_fr_account_account` (template_fr.py:56-62). */
export const FR_ACCOUNT_DEFAULTS: Readonly<Record<string, FrTemplateFields>> = {
  pcg_31_account: {
    account_stock_expense_id: ref('account.account', 'pcg_601_account'),
    account_stock_variation_id: ref('account.account', 'pcg_6031'),
  },
};

/**
 * `_get_bank_fees_reco_account` (template_fr.py:46-54): the search domain for
 * the French bank-fees reconciliation account, with `limit=1`; when no row
 * matches, the caller falls back to `super()`.
 */
export const BANK_FEES_RECO_ACCOUNT_DOMAIN = [
  ['code', '=', '627800'],
  ['account_type', '=', 'expense'],
  ['name', '=', 'Other expenses and commissions on services supplied'],
] as const;

/** `limit=1` of the same search (template_fr.py:53). */
export const BANK_FEES_RECO_ACCOUNT_LIMIT = 1;
