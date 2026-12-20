import { describe, expect, test } from 'bun:test';

import { CH_CHART_TEMPLATE_DEFAULTS, type ChTemplateDefaultValue } from '@odoo/addon-l10n-ch';

const literal = (value: string): ChTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});
const view = (xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model: 'ir.ui.view',
  xmlid,
});
const paperformat = (xmlid: string): ChTemplateDefaultValue => ({
  kind: 'ref',
  model: 'report.paperformat',
  xmlid,
});

describe('CH_CHART_TEMPLATE_DEFAULTS (l10n_ch template_ch.py)', () => {
  test('pins every default of the source', () => {
    expect(CH_CHART_TEMPLATE_DEFAULTS).toEqual({
      // _get_ch_template_data, template_ch.py:10-13
      codeDigits: '4',
      // _get_ch_res_company, template_ch.py:16-42
      company: {
        accountFiscalCountryId: country('base.ch'),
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
        accountSaleTaxId: tax('vat_sale_81'),
        accountPurchaseTaxId: tax('vat_purchase_81'),
        externalReportLayoutId: view('l10n_din5008.external_layout_din5008'),
        paperformatId: paperformat('l10n_din5008.paperformat_euro_din'),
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
    });
  });

  test('the company mapping has 22 fields and one account row', () => {
    expect(Object.keys(CH_CHART_TEMPLATE_DEFAULTS.company)).toHaveLength(22);
    expect(Object.keys(CH_CHART_TEMPLATE_DEFAULTS.accounts)).toEqual(['ch_coa_1210']);
  });

  test('every account and tax reference targets a Swiss chart xmlid', () => {
    const values = [
      ...Object.values(CH_CHART_TEMPLATE_DEFAULTS.company),
      ...Object.values(CH_CHART_TEMPLATE_DEFAULTS.accounts).flatMap((fields) =>
        Object.values(fields),
      ),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(value.xmlid.startsWith('ch_coa_')).toBe(true);
      if (value.model === 'account.tax') expect(value.xmlid.startsWith('vat_')).toBe(true);
    }
  });
});
