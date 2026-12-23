import type { FrTemplateFields, FrTemplateRefModel, FrTemplateValue } from './chart-template';

/**
 * `res.company` chart-template defaults of the French templates.
 *
 * Sources: odoo-old/addons/l10n_fr_account/models/template_fr.py:17-37
 * (_get_fr_res_company), template_fr_asso.py:16-42 (_get_fr_asso_res_company)
 * and template_fr_comp.py:17-44 (_get_fr_comp_res_company). Odoo keys each
 * mapping by `self.env.company.id`; the mapping targets the company being
 * loaded, so the key is dropped here. Keys and values are the Odoo field names
 * and xmlids verbatim.
 */

const ref = (model: FrTemplateRefModel, xmlid: string): FrTemplateValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const literal = (value: string | number | boolean): FrTemplateValue => ({
  kind: 'literal',
  value,
});

const COMMON_PREFIXES = {
  account_fiscal_country_id: ref('res.country', 'base.fr'),
  bank_account_code_prefix: literal('512'),
  cash_account_code_prefix: literal('53'),
  transfer_account_code_prefix: literal('58'),
} satisfies FrTemplateFields;

const COMMON_EXCHANGE_AND_JOURNALS = {
  income_currency_exchange_account_id: ref('account.account', 'pcg_766'),
  expense_currency_exchange_account_id: ref('account.account', 'pcg_666'),
  account_journal_suspense_account_id: ref('account.account', 'pcg_471'),
  account_journal_early_pay_discount_loss_account_id: ref('account.account', 'pcg_665'),
  account_journal_early_pay_discount_gain_account_id: ref('account.account', 'pcg_765'),
  deferred_expense_account_id: ref('account.account', 'pcg_486'),
  deferred_revenue_account_id: ref('account.account', 'pcg_487'),
} satisfies FrTemplateFields;

const COMMON_TAXES = {
  account_sale_tax_id: ref('account.tax', 'tva_normale'),
  account_purchase_tax_id: ref('account.tax', 'tva_acq_normale'),
} satisfies FrTemplateFields;

/** `_get_fr_res_company` (template_fr.py:17-37), 16 fields. */
export const FR_COMPANY_DEFAULTS: FrTemplateFields = {
  ...COMMON_PREFIXES,
  ...COMMON_EXCHANGE_AND_JOURNALS,
  l10n_fr_rounding_difference_loss_account_id: ref('account.account', 'pcg_658'),
  l10n_fr_rounding_difference_profit_account_id: ref('account.account', 'pcg_758'),
  ...COMMON_TAXES,
};

/** `_get_fr_asso_res_company` (template_fr_asso.py:16-42), 22 fields. */
export const FR_ASSO_COMPANY_DEFAULTS: FrTemplateFields = {
  ...COMMON_PREFIXES,
  ...COMMON_EXCHANGE_AND_JOURNALS,
  l10n_fr_rounding_difference_loss_account_id: ref('account.account', 'pcg_658'),
  l10n_fr_rounding_difference_profit_account_id: ref('account.account', 'pcg_758'),
  ...COMMON_TAXES,
  expense_account_id: ref('account.account', 'pcg_607_account'),
  income_account_id: ref('account.account', 'pcg_707_account'),
  receivable_account_id: ref('account.account', 'pcg_411_account'),
  payable_account_id: ref('account.account', 'pcg_401_account'),
  downpayment_account_id: ref('account.account', 'pcg_4191'),
  account_stock_valuation_id: ref('account.account', 'pcg_31_account'),
};

/** `_get_fr_comp_res_company` (template_fr_comp.py:17-44), 23 fields. */
export const FR_COMP_COMPANY_DEFAULTS: FrTemplateFields = {
  ...COMMON_PREFIXES,
  account_default_pos_receivable_account_id: ref('account.account', 'fr_pcg_recv_pos'),
  ...COMMON_EXCHANGE_AND_JOURNALS,
  l10n_fr_rounding_difference_loss_account_id: ref('account.account', 'pcg_4768'),
  l10n_fr_rounding_difference_profit_account_id: ref('account.account', 'pcg_4778'),
  ...COMMON_TAXES,
  expense_account_id: ref('account.account', 'pcg_607_account'),
  income_account_id: ref('account.account', 'pcg_707_account'),
  receivable_account_id: ref('account.account', 'fr_pcg_recv'),
  payable_account_id: ref('account.account', 'fr_pcg_pay'),
  downpayment_account_id: ref('account.account', 'pcg_4191'),
  account_stock_valuation_id: ref('account.account', 'pcg_31_account'),
};

/** The company defaults of every French template, keyed by template code. */
export const FR_COMPANY_DEFAULTS_BY_TEMPLATE: Readonly<Record<string, FrTemplateFields>> = {
  fr: FR_COMPANY_DEFAULTS,
  fr_asso: FR_ASSO_COMPANY_DEFAULTS,
  fr_comp: FR_COMP_COMPANY_DEFAULTS,
};
