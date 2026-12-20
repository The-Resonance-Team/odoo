/**
 * Spanish chart-template data and company defaults, ported from Odoo 20's
 * l10n_es template_es_*.py. The template loader itself stays in the database
 * layer; this module exposes the pure mapping a caller applies to rows.
 */

/** A template default's target model, referenced by its Odoo xmlid. */
export type EsTemplateRefModel = 'res.country' | 'account.account' | 'account.tax';

/** One value of a chart-template default. */
export type EsTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: EsTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping (camelCase Prisma field names). */
export type EsTemplateFieldValues = Readonly<Record<string, EsTemplateDefaultValue>>;

/** The `@template(...)` header data of a Spanish chart. */
export interface EsChartTemplateData {
  readonly name: string;
  readonly parent: string | null;
  readonly visible?: 0;
  readonly sequence?: number;
}

/**
 * The six Spanish chart templates. Sources: template_es_common.py:10-15
 * (es_common, hidden), template_es_full.py:10-14, template_es_pymes.py:10-15
 * (sequence 0), template_es_assec.py:10-15, template_es_coop_pymes.py:9-13 and
 * template_es_coop_full.py:9-13 (parent is the cooperative SMEs chart).
 */
export const ES_CHART_TEMPLATES: Readonly<Record<string, EsChartTemplateData>> = {
  es_common: { name: 'Common', parent: null, visible: 0 },
  es_full: { name: 'Complete (2008)', parent: 'es_common' },
  es_pymes: { name: 'SMEs (2008)', parent: 'es_common', sequence: 0 },
  es_assec: { name: 'Non-profit entities (2008)', parent: 'es_common' },
  es_coop_pymes: { name: 'Cooperatives - SMEs (2008)', parent: 'es_common' },
  es_coop_full: { name: 'Cooperatives - Complete (2008)', parent: 'es_coop_pymes' },
};

const literal = (value: string): EsTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (model: EsTemplateRefModel, xmlid: string): EsTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * `_get_es_common_res_company` (template_es_common.py:17-42): the company
 * defaults shared by every Spanish chart. Keys are Prisma field names; the
 * Odoo source name is the snake_case form.
 */
export const ES_COMMON_COMPANY_DEFAULTS: EsTemplateFieldValues = {
  accountFiscalCountryId: ref('res.country', 'base.es'),
  bankAccountCodePrefix: literal('572'),
  cashAccountCodePrefix: literal('570'),
  transferAccountCodePrefix: literal('57299'),
  accountDefaultPosReceivableAccountId: ref('account.account', 'account_common_4301'),
  incomeCurrencyExchangeAccountId: ref('account.account', 'account_common_768'),
  expenseCurrencyExchangeAccountId: ref('account.account', 'account_common_668'),
  accountJournalSuspenseAccountId: ref('account.account', 'account_common_572998'),
  accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'account_common_7060'),
  accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'account_common_6060'),
  defaultCashDifferenceIncomeAccountId: ref('account.account', 'account_common_778'),
  defaultCashDifferenceExpenseAccountId: ref('account.account', 'account_common_678'),
  deferredExpenseAccountId: ref('account.account', 'account_common_480'),
  deferredRevenueAccountId: ref('account.account', 'account_common_485'),
  expenseAccountId: ref('account.account', 'account_common_600'),
  incomeAccountId: ref('account.account', 'account_common_7000'),
  receivableAccountId: ref('account.account', 'account_common_4300'),
  payableAccountId: ref('account.account', 'account_common_4100'),
  accountStockValuationId: ref('account.account', 'account_common_310'),
  accountSaleTaxId: ref('account.tax', 'account_tax_template_s_iva21b'),
  accountPurchaseTaxId: ref('account.tax', 'account_tax_template_p_iva21_bc'),
};

/**
 * The per-chart `_get_es_*_res_company` overrides
 * (template_es_full.py:17-28, template_es_pymes.py:18-28,
 * template_es_assec.py:18-27, template_es_coop_full.py:16-26,
 * template_es_coop_pymes.py:16-26). All five repeat the same values.
 */
const ES_CHART_COMPANY_OVERRIDES: EsTemplateFieldValues = {
  accountFiscalCountryId: ref('res.country', 'base.es'),
  bankAccountCodePrefix: literal('572'),
  cashAccountCodePrefix: literal('570'),
  transferAccountCodePrefix: literal('57299'),
  accountSaleTaxId: ref('account.tax', 'account_tax_template_s_iva21b'),
  accountPurchaseTaxId: ref('account.tax', 'account_tax_template_p_iva21_bc'),
};

/**
 * `_get_es_common_account_journal` (template_es_common.py:45-51): the
 * purchase journal's non-deductible account.
 */
export const ES_COMMON_JOURNAL_DEFAULTS: Readonly<Record<string, EsTemplateFieldValues>> = {
  purchase: { nonDeductibleAccountId: ref('account.account', 'account_common_544') },
};

/** Everything one chart contributes besides its account rows. */
export interface EsChartTemplateDefaults {
  readonly data: EsChartTemplateData;
  /** Parent defaults first, then this chart's overrides. */
  readonly company: EsTemplateFieldValues;
  readonly journals: Readonly<Record<string, EsTemplateFieldValues>>;
}

function resolveTemplate(chartCode: string): EsChartTemplateData {
  const data = ES_CHART_TEMPLATES[chartCode];
  if (!data) throw new Error(`unknown Spanish chart template: ${chartCode}`);
  return data;
}

/** The chart and its ancestors, root first (the template merge order). */
export function esChartParentChain(chartCode: string): readonly string[] {
  const chain: string[] = [];
  let current: string | null = chartCode;
  while (current) {
    chain.unshift(current);
    current = resolveTemplate(current).parent;
  }
  return chain;
}

/**
 * The company and journal defaults of a chart, resolved through its parent
 * chain the way the Odoo template loader merges them (child wins). Account
 * defaults live in `esChartAccountDefaults` (account-defaults.ts).
 */
export function esChartTemplateDefaults(chartCode: string): EsChartTemplateDefaults {
  const chain = esChartParentChain(chartCode);
  const company: Record<string, EsTemplateDefaultValue> = {};
  const journals: Record<string, EsTemplateFieldValues> = {};
  for (const code of chain) {
    if (code === 'es_common') {
      Object.assign(company, ES_COMMON_COMPANY_DEFAULTS);
      Object.assign(journals, ES_COMMON_JOURNAL_DEFAULTS);
    }
    if (code !== 'es_common') {
      Object.assign(company, ES_CHART_COMPANY_OVERRIDES);
    }
  }
  return { data: resolveTemplate(chartCode), company, journals };
}
