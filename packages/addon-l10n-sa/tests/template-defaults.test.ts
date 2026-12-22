import { describe, expect, test } from 'bun:test';

import {
  SA_CHART_DATA,
  SaError,
  saChartTemplateDefaults,
  type SaTemplateDefaultValue,
} from '@odoo/addon-l10n-sa';

const literal = (value: string | boolean | number): SaTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US: string }): SaTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): SaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): SaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): SaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});
const paperformat = (xmlid: string): SaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'report.paperformat',
  xmlid,
});

const thrown = (run: () => unknown): SaError => {
  try {
    run();
  } catch (error) {
    return error as SaError;
  }
  throw new Error('expected the mapping to throw');
};

describe('saChartTemplateDefaults (l10n_sa template_sa.py)', () => {
  test('pins every company default of the source', () => {
    expect(saChartTemplateDefaults().codeDigits).toBe('6');
    expect(saChartTemplateDefaults().company).toEqual({
      // template_sa.py:19-44
      accountFiscalCountryId: country('base.sa'),
      taxCalculationRoundingMethod: literal('round_globally'),
      bankAccountCodePrefix: literal('160'),
      cashAccountCodePrefix: literal('105'),
      transferAccountId: account('sa_account_170101'),
      accountDefaultPosReceivableAccountId: account('sa_account_102012'),
      incomeCurrencyExchangeAccountId: account('sa_account_500011'),
      expenseCurrencyExchangeAccountId: account('sa_account_400053'),
      accountJournalSuspenseAccountId: account('sa_account_160103'),
      accountJournalEarlyPayDiscountLossAccountId: account('sa_account_430800'),
      accountJournalEarlyPayDiscountGainAccountId: account('sa_account_510500'),
      defaultCashDifferenceIncomeAccountId: account('sa_account_999001'),
      defaultCashDifferenceExpenseAccountId: account('sa_account_999002'),
      accountSaleTaxId: tax('sa_sales_tax_15'),
      accountPurchaseTaxId: tax('sa_purchase_tax_15'),
      expenseAccountId: account('sa_account_400001'),
      incomeAccountId: account('sa_account_500001'),
      receivableAccountId: account('sa_account_102011'),
      payableAccountId: account('sa_account_201002'),
      deferredExpenseAccountId: account('sa_account_104020'),
      deferredRevenueAccountId: account('sa_account_201018'),
      accountCashBasisBaseAccountId: account('sa_account_201030'),
      accountStockValuationId: account('sa_account_131100'),
      paperformatId: paperformat('l10n_sa.paperformat_l10n_sa_a4'),
    });
  });

  test('pins the three SA journals and the bank default account', () => {
    expect(saChartTemplateDefaults().journals).toEqual({
      tax_adjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(10),
      },
      ifrs16: {
        name: text({ en_US: 'IFRS 16 Right of Use Asset' }),
        code: literal('IFRS'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      zakat: {
        name: text({ en_US: 'Zakat' }),
        code: literal('ZAKAT'),
        type: literal('general'),
        showOnDashboard: literal(true),
        sequence: literal(11),
      },
      bank: { defaultAccountId: account('sa_account_160100') },
    });
  });

  test('pins the nine account defaults', () => {
    const defaults = saChartTemplateDefaults().accounts;
    expect(Object.keys(defaults)).toEqual([
      'sa_account_100105',
      'sa_account_100106',
      'sa_account_100107',
      'sa_account_100108',
      'sa_account_100109',
      'sa_account_100110',
      'sa_account_100111',
      'sa_account_100112',
      'sa_account_131100',
    ]);
    expect(defaults.sa_account_100105).toEqual({
      assetDepreciationAccountId: account('sa_account_100105'),
      assetExpenseAccountId: account('sa_account_401002'),
    });
    expect(defaults.sa_account_100112).toEqual({
      assetDepreciationAccountId: account('sa_account_100112'),
      assetExpenseAccountId: account('sa_account_401005'),
    });
    expect(defaults.sa_account_131100).toEqual({
      accountStockVariationId: account('sa_account_400001'),
    });
  });

  test('lists the defaults the pinned schema cannot store', () => {
    const gaps = saChartTemplateDefaults().schemaGaps;
    expect(gaps).toHaveLength(18);
    expect(gaps).toContain('company.deferredExpenseAccountId');
    expect(gaps).toContain('company.deferredRevenueAccountId');
    expect(gaps).toContain('account.sa_account_100105.assetDepreciationAccountId');
    expect(gaps).toContain('account.sa_account_100112.assetExpenseAccountId');
  });

  test('every shipped target resolves', () => {
    expect(() => saChartTemplateDefaults()).not.toThrow();
  });

  test('fails closed when the chart is missing an account target', () => {
    const chart = {
      ...SA_CHART_DATA,
      accounts: SA_CHART_DATA.accounts.filter((row) => row.xmlid !== 'sa_account_170101'),
    };
    const error = thrown(() => saChartTemplateDefaults(chart));
    expect(error).toBeInstanceOf(SaError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain(
      'company.transferAccountId -> account.account sa_account_170101',
    );
  });

  test('fails closed when the chart is missing a tax target', () => {
    const chart = {
      ...SA_CHART_DATA,
      taxes: SA_CHART_DATA.taxes.filter((row) => row.xmlid !== 'sa_sales_tax_15'),
    };
    const error = thrown(() => saChartTemplateDefaults(chart));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId -> account.tax sa_sales_tax_15');
  });
});
