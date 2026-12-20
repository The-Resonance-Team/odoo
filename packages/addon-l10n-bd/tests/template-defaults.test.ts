import { describe, expect, test } from 'bun:test';

import {
  BD_ACCOUNTS,
  BD_TAXES,
  BdTemplateError,
  bdAccountParentXmlid,
  bdChartTemplateDefaults,
  type BdTemplateDefaultValue,
} from '@odoo/addon-l10n-bd';

const literal = (value: string | number | boolean): BdTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US?: string }): BdTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): BdTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): BdTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): BdTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BdTemplateError => {
  try {
    run();
  } catch (error) {
    return error as BdTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('bdChartTemplateDefaults (l10n_bd template_bd.py)', () => {
  test('pins every company default of _get_bd_res_company', () => {
    const defaults = bdChartTemplateDefaults();
    expect(defaults.codeDigits).toBe('6');
    expect(defaults.templateData).toEqual({});
    expect(defaults.company).toEqual({
      // template_bd.py:17-39
      accountFiscalCountryId: country('base.bd'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1111'),
      accountDefaultPosReceivableAccountId: account('l10n_bd_112200'),
      accountJournalSuspenseAccountId: account('l10n_bd_111400'),
      defaultCashDifferenceIncomeAccountId: account('l10n_bd_700020'),
      defaultCashDifferenceExpenseAccountId: account('l10n_bd_820070'),
      incomeCurrencyExchangeAccountId: account('l10n_bd_700010'),
      expenseCurrencyExchangeAccountId: account('l10n_bd_820020'),
      transferAccountId: account('l10n_bd_111500'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_bd_610330'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_bd_700030'),
      deferredRevenueAccountId: account('l10n_bd_214010'),
      deferredExpenseAccountId: account('l10n_bd_114150'),
      fiscalyearLastMonth: literal('6'),
      fiscalyearLastDay: literal(30),
      accountSaleTaxId: tax('bd_sale_tax_vat_15'),
      accountPurchaseTaxId: tax('bd_purchase_tax_vat_15'),
      incomeAccountId: account('l10n_bd_400100'),
      expenseAccountId: account('l10n_bd_610010'),
      receivableAccountId: account('l10n_bd_112100'),
      payableAccountId: account('l10n_bd_211010'),
      accountStockValuationId: account('l10n_bd_115300'),
    });
    expect(Object.keys(defaults.company)).toHaveLength(23);
  });

  test('pins the account defaults of _get_bd_account_account', () => {
    expect(bdChartTemplateDefaults().accounts).toEqual({
      // template_bd.py:64-66
      l10n_bd_115300: { accountStockVariationId: account('l10n_bd_820040') },
      // template_bd.py:67-72
      l10n_bd_121200: {
        assetDepreciationAccountId: account('l10n_bd_121300'),
        assetExpenseAccountId: account('l10n_bd_810100'),
      },
      l10n_bd_121400: {
        assetDepreciationAccountId: account('l10n_bd_121500'),
        assetExpenseAccountId: account('l10n_bd_810200'),
      },
      l10n_bd_121600: {
        assetDepreciationAccountId: account('l10n_bd_121700'),
        assetExpenseAccountId: account('l10n_bd_810300'),
      },
      l10n_bd_121800: {
        assetDepreciationAccountId: account('l10n_bd_121900'),
        assetExpenseAccountId: account('l10n_bd_810400'),
      },
      l10n_bd_122100: {
        assetDepreciationAccountId: account('l10n_bd_122200'),
        assetExpenseAccountId: account('l10n_bd_810500'),
      },
      l10n_bd_123100: {
        assetDepreciationAccountId: account('l10n_bd_123200'),
        assetExpenseAccountId: account('l10n_bd_810600'),
      },
    });
  });

  test('has one account mapping per template row and one journal', () => {
    const defaults = bdChartTemplateDefaults();
    expect(Object.keys(defaults.accounts)).toHaveLength(7);
    expect(Object.keys(defaults.journals)).toHaveLength(1);
  });

  test('pins the tax adjustment journal of _get_bd_account_journal', () => {
    expect(bdChartTemplateDefaults().journals).toEqual({
      // template_bd.py:45-51
      taxAdjustment: {
        name: text({ en_US: 'Tax Adjustments' }),
        code: literal('TA'),
        type: literal('general'),
        showOnDashboard: literal(true),
      },
    });
  });

  test('pins the parent-prefix override', () => {
    expect(bdChartTemplateDefaults().accountParentXmlidByCodePrefix).toEqual({
      '1111': 'l10n_bd_group_111',
    });
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutReceivable = BD_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_bd_112100');
    const error = thrown(() => bdChartTemplateDefaults(withoutReceivable));
    expect(error).toBeInstanceOf(BdTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.receivableAccountId');
    expect(error.message).toContain('account.account l10n_bd_112100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleVat = BD_TAXES.filter((row) => row.xmlid !== 'bd_sale_tax_vat_15');
    const error = thrown(() => bdChartTemplateDefaults(BD_ACCOUNTS, withoutSaleVat));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax bd_sale_tax_vat_15');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => bdChartTemplateDefaults(BD_ACCOUNTS, BD_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bd');
  });

  test('the parent-prefix target missing from the bundle fails closed', () => {
    const withoutGroup111 = BD_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_bd_group_111');
    const error = thrown(() => bdChartTemplateDefaults(withoutGroup111));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accountParentXmlidByCodePrefix');
    expect(error.message).toContain('account.account l10n_bd_group_111');
  });
});

describe('bdAccountParentXmlid (_get_account_parent_xmlid override)', () => {
  test('template bd maps the bank/cash prefix and nothing else', () => {
    expect(bdAccountParentXmlid('1111', 'bd')).toBe('l10n_bd_group_111');
    expect(bdAccountParentXmlid('1121', 'bd')).toBeNull();
    expect(bdAccountParentXmlid('', 'bd')).toBeNull();
  });

  test('template bd never falls back to the inherited implementation', () => {
    const superImpl = (): string | null => 'super_target';
    expect(bdAccountParentXmlid('9999', 'bd', superImpl)).toBeNull();
    expect(bdAccountParentXmlid('1111', 'bd', superImpl)).toBe('l10n_bd_group_111');
  });

  test('other templates delegate to the inherited implementation', () => {
    const calls: { codePrefix: string; templateCode: string }[] = [];
    const superImpl = (codePrefix: string, templateCode: string): string | null => {
      calls.push({ codePrefix, templateCode });
      return 'super_target';
    };
    expect(bdAccountParentXmlid('1111', 'vn', superImpl)).toBe('super_target');
    expect(calls).toEqual([{ codePrefix: '1111', templateCode: 'vn' }]);
    // The base implementation returns nothing (chart_template.py:889-890).
    expect(bdAccountParentXmlid('1111', 'vn')).toBeNull();
  });
});
