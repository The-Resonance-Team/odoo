// Pure port of the l10n_ch chart-template defaults.
// Source: odoo-old/addons/l10n_ch/models/template_ch.py
// (_get_ch_template_data :10-13, _get_ch_res_company :16-42,
// _get_ch_account_account :45-51).
// Plain data only: no ORM, recordsets or database. The loader that applies
// these values to company/account rows is out of scope.

/** A template default's target model, referenced by its Odoo xmlid. */
export type ChTemplateRefModel =
  | 'res.country'
  | 'account.account'
  | 'account.tax'
  | 'ir.ui.view'
  | 'report.paperformat';

/** One value of a chart-template default. */
export type ChTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'ref'; readonly model: ChTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type ChTemplateFieldValues = Readonly<Record<string, ChTemplateDefaultValue>>;

/** The Swiss template defaults, keyed like Odoo's template methods. */
export interface ChChartTemplateDefaults {
  /** _get_ch_template_data code_digits: account codes are padded to 4. */
  readonly codeDigits: string;
  /** _get_ch_res_company, applied to the loaded company. */
  readonly company: ChTemplateFieldValues;
  /** _get_ch_account_account, keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, ChTemplateFieldValues>>;
}

const literal = (value: string): ChTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (model: ChTemplateRefModel, xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});
const account = (xmlid: string): ChTemplateDefaultValue => ref('account.account', xmlid);

/**
 * Every default of template_ch.py. Odoo keys _get_ch_res_company by
 * self.env.company.id; the mapping targets the company being loaded, so no id
 * is embedded here.
 */
export const CH_CHART_TEMPLATE_DEFAULTS: ChChartTemplateDefaults = {
  // _get_ch_template_data, template_ch.py:10-13
  codeDigits: '4',
  // _get_ch_res_company, template_ch.py:16-42
  company: {
    accountFiscalCountryId: ref('res.country', 'base.ch'),
    bankAccountCodePrefix: literal('102'),
    cashAccountCodePrefix: literal('100'),
    transferAccountCodePrefix: literal('1090'),
    accountDefaultPosReceivableAccountId: account('ch_coa_1101'),
    incomeCurrencyExchangeAccountId: account('ch_coa_3806'),
    expenseCurrencyExchangeAccountId: account('ch_coa_4906'),
    accountJournalEarlyPayDiscountLossAccountId: account('ch_coa_4900'),
    accountJournalEarlyPayDiscountGainAccountId: account('ch_coa_3800'),
    defaultCashDifferenceExpenseAccountId: account('ch_coa_4991'),
    defaultCashDifferenceIncomeAccountId: account('ch_coa_4992'),
    deferredExpenseAccountId: account('ch_coa_1300'),
    deferredRevenueAccountId: account('ch_coa_2301'),
    accountSaleTaxId: ref('account.tax', 'vat_sale_81'),
    accountPurchaseTaxId: ref('account.tax', 'vat_purchase_81'),
    externalReportLayoutId: ref('ir.ui.view', 'l10n_din5008.external_layout_din5008'),
    paperformatId: ref('report.paperformat', 'l10n_din5008.paperformat_euro_din'),
    expenseAccountId: account('ch_coa_4200'),
    incomeAccountId: account('ch_coa_3200'),
    receivableAccountId: account('ch_coa_1100'),
    payableAccountId: account('ch_coa_2000'),
    accountStockValuationId: account('ch_coa_1210'),
  },
  // _get_ch_account_account, template_ch.py:45-51
  accounts: {
    ch_coa_1210: {
      accountStockExpenseId: account('ch_coa_4000'),
      accountStockVariationId: account('ch_coa_4801'),
    },
  },
};
