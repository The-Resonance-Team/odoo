import type { KmTemplateDefaultValue, KmTemplateFieldValues, KmTranslatedText } from './types';

/**
 * Chart-template declarations of l10n_km as pure data.
 *
 * Provenance: odoo-old/addons/l10n_km/models/template_km.py:8-30 and
 * template_km_syscebnl.py:8-30, on top of the parent charts
 * l10n_syscohada/models/template_syscohada.py:8-32 and
 * template_syscebnl.py:9-35. Account codes are padded to `codeDigits`
 * (account/models/chart_template.py:548-553) and the company mapping is
 * written to the company being loaded (chart_template.py:516-546).
 */

/** One template function's contribution to the merged template data. */
export interface KmTemplateLayer {
  readonly name?: KmTranslatedText;
  readonly parent?: string;
  readonly codeDigits?: string;
}

/** The effective `template_data` mapping of a chart after the parent merge. */
export interface KmTemplateData {
  readonly name: KmTranslatedText;
  readonly parent: string | null;
  readonly codeDigits: string;
}

/** `_get_km_template_data` (template_km.py:8-14). */
export const KM_TEMPLATE_LAYER: KmTemplateLayer = {
  name: { en_US: 'SYSCOHADA for Companies' },
  parent: 'syscohada',
  codeDigits: '6',
};

/** `_get_syscohada_template_data` (template_syscohada.py:8-13). */
export const SYSCOHADA_TEMPLATE_LAYER: KmTemplateLayer = {
  name: { en_US: 'SYSCOHADA - Revised' },
  codeDigits: '6',
};

/** `_get_km_syscebnl_template_data` (template_km_syscebnl.py:8-14). */
export const KM_SYSCEBNL_TEMPLATE_LAYER: KmTemplateLayer = {
  name: { en_US: 'SYSCEBNL for Associations' },
  parent: 'syscebnl',
  codeDigits: '6',
};

/** `_get_syscebnl_template_data` (template_syscebnl.py:9-14). */
export const SYSCEBNL_TEMPLATE_LAYER: KmTemplateLayer = {
  name: { en_US: 'SYSCEBNL' },
  codeDigits: '6',
};

/**
 * Merges template layers in Odoo's application order.
 *
 * `_get_chart_template_data` iterates `[None] + _get_parent_template(code)`
 * and updates one dict per key (chart_template.py:855-887), while
 * `_get_parent_template` returns the child first and the root last
 * (chart_template.py:1280-1287). A later layer therefore replaces an earlier
 * one wholesale: the parent's `name` wins over the child's. `parent` and
 * `codeDigits` survive when the parent layer does not set them.
 */
export function mergeTemplateLayers(layers: readonly KmTemplateLayer[]): KmTemplateData {
  const merged: { name: KmTranslatedText; parent: string | null; codeDigits: string } = {
    name: { en_US: '' },
    parent: null,
    codeDigits: '6',
  };
  for (const layer of layers) {
    if (layer.name) merged.name = layer.name;
    if (layer.parent !== undefined) merged.parent = layer.parent;
    if (layer.codeDigits !== undefined) merged.codeDigits = layer.codeDigits;
  }
  return merged;
}

/** The effective `km` template data: km layer, then its `syscohada` parent. */
export function kmEffectiveTemplateData(): KmTemplateData {
  return mergeTemplateLayers([KM_TEMPLATE_LAYER, SYSCOHADA_TEMPLATE_LAYER]);
}

/** The effective `km_syscebnl` template data: km layer, then `syscebnl`. */
export function kmSyscebnlEffectiveTemplateData(): KmTemplateData {
  return mergeTemplateLayers([KM_SYSCEBNL_TEMPLATE_LAYER, SYSCEBNL_TEMPLATE_LAYER]);
}

const literal = (value: string | boolean): KmTemplateDefaultValue => ({ kind: 'literal', value });

const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): KmTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

/**
 * The three company fields l10n_km overrides after the parent chart mapping
 * (template_km.py:18-25 and template_km_syscebnl.py:18-25). `update()` keeps
 * every other parent key.
 */
export const KM_COMPANY_OVERRIDES: KmTemplateFieldValues = {
  accountFiscalCountryId: ref('res.country', 'base.km'),
  accountSaleTaxId: ref('account.tax', 'tva_sale_10'),
  accountPurchaseTaxId: ref('account.tax', 'tva_purchase'),
};

/** `_get_km_syscebnl_res_company` overrides (template_km_syscebnl.py:19-24). */
export const KM_SYSCEBNL_COMPANY_OVERRIDES: KmTemplateFieldValues = {
  accountFiscalCountryId: ref('res.country', 'base.km'),
  accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_10'),
  accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase'),
};

/**
 * `_get_syscohada_res_company` (template_syscohada.py:15-32), inherited by the
 * km chart through `super()`. The parent addon is not part of this workspace,
 * so the mapping is transcribed here to keep the km defaults complete.
 */
export const SYSCOHADA_COMPANY_DEFAULTS: KmTemplateFieldValues = {
  bankAccountCodePrefix: literal('521'),
  cashAccountCodePrefix: literal('571'),
  transferAccountCodePrefix: literal('585'),
  accountDefaultPosReceivableAccountId: ref('account.account', 'pcg_4113'),
  incomeCurrencyExchangeAccountId: ref('account.account', 'pcg_776'),
  expenseCurrencyExchangeAccountId: ref('account.account', 'pcg_676'),
  accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'pcg_6019'),
  accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'pcg_7019'),
  expenseAccountId: ref('account.account', 'pcg_6011'),
  incomeAccountId: ref('account.account', 'pcg_7011'),
  receivableAccountId: ref('account.account', 'pcg_4111'),
  payableAccountId: ref('account.account', 'pcg_4011'),
};

/**
 * `_get_syscebnl_res_company` (template_syscebnl.py:16-35), inherited by the
 * km_syscebnl chart through `super()`; transcribed for the same reason.
 */
export const SYSCEBNL_COMPANY_DEFAULTS: KmTemplateFieldValues = {
  bankAccountCodePrefix: literal('521'),
  cashAccountCodePrefix: literal('571'),
  transferAccountCodePrefix: literal('585'),
  accountDefaultPosReceivableAccountId: ref('account.account', 'syscebnl_412'),
  incomeCurrencyExchangeAccountId: ref('account.account', 'syscebnl_776'),
  expenseCurrencyExchangeAccountId: ref('account.account', 'syscebnl_676'),
  accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'syscebnl_601'),
  accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'syscebnl_773'),
  defaultCashDifferenceExpenseAccountId: ref('account.account', 'syscebnl_658'),
  defaultCashDifferenceIncomeAccountId: ref('account.account', 'syscebnl_758'),
  expenseAccountId: ref('account.account', 'syscebnl_601'),
  incomeAccountId: ref('account.account', 'syscebnl_7051'),
  receivableAccountId: ref('account.account', 'syscebnl_409'),
  payableAccountId: ref('account.account', 'syscebnl_419'),
};

/**
 * The km company mapping: the parent mapping updated with the three l10n_km
 * overrides (template_km.py:18-26). The parent argument is the caller's
 * because the parent chart is a separate addon.
 */
export function kmCompanyDefaults(
  parent: KmTemplateFieldValues = SYSCOHADA_COMPANY_DEFAULTS,
): KmTemplateFieldValues {
  return { ...parent, ...KM_COMPANY_OVERRIDES };
}

/**
 * The km_syscebnl company mapping: the SYSCEBNL parent mapping updated with
 * the three l10n_km overrides (template_km_syscebnl.py:18-26).
 */
export function kmSyscebnlCompanyDefaults(
  parent: KmTemplateFieldValues = SYSCEBNL_COMPANY_DEFAULTS,
): KmTemplateFieldValues {
  return { ...parent, ...KM_SYSCEBNL_COMPANY_OVERRIDES };
}

/** Where a chart's `account.account` rows come from. */
export interface KmAccountTemplateSource {
  readonly templateCode: string;
  readonly module: 'l10n_syscohada';
  /** Parent-first CSV files `_parse_csv` reads (chart_template.py:1346-1400). */
  readonly templateCsvFiles: readonly string[];
}

/**
 * `_get_km_account_account` parses the parent module's CSV
 * (template_km.py:28-30). The km chain is ['km', 'syscohada'] and l10n_km
 * ships no account.account-km.csv, so only the parent file is read.
 */
export const KM_ACCOUNT_SOURCE: KmAccountTemplateSource = {
  templateCode: 'km',
  module: 'l10n_syscohada',
  templateCsvFiles: ['account.account-syscohada.csv'],
};

/**
 * `_get_km_syscebnl_account_account` parses the parent module's CSV
 * (template_km_syscebnl.py:28-30); the chain is ['km_syscebnl', 'syscebnl']
 * and l10n_km ships no account.account CSV, so only the parent file is read.
 */
export const KM_SYSCEBNL_ACCOUNT_SOURCE: KmAccountTemplateSource = {
  templateCode: 'km_syscebnl',
  module: 'l10n_syscohada',
  templateCsvFiles: ['account.account-syscebnl.csv'],
};
