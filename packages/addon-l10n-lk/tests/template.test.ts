import { describe, expect, test } from 'bun:test';

import {
  LK_ACCOUNTS,
  LK_TAXES,
  LkTemplateTargetError,
  lkAccountParentXmlid,
  lkChartTemplateDefaults,
  type LkTemplateDefaultValue,
} from '@odoo/addon-l10n-lk';

const literal = (value: string): LkTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string }): LkTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): LkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): LkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): LkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): LkTemplateTargetError => {
  try {
    run();
  } catch (error) {
    return error as LkTemplateTargetError;
  }
  throw new Error('expected the mapping to throw');
};

describe('lkChartTemplateDefaults (l10n_lk template_lk.py)', () => {
  test('pins every company default of the source', () => {
    expect(lkChartTemplateDefaults().company).toEqual({
      // _get_lk_res_company, template_lk.py:16-43
      accountFiscalCountryId: country('base.lk'),
      bankAccountCodePrefix: literal('1101'),
      cashAccountCodePrefix: literal('1102'),
      transferAccountCodePrefix: literal('1106'),
      transferAccountId: account('l10n_lk_110600'),
      accountDefaultPosReceivableAccountId: account('l10n_lk_120200'),
      incomeCurrencyExchangeAccountId: account('l10n_lk_420200'),
      expenseCurrencyExchangeAccountId: account('l10n_lk_521000'),
      accountJournalSuspenseAccountId: account('l10n_lk_110300'),
      defaultCashDifferenceExpenseAccountId: account('l10n_lk_521400'),
      defaultCashDifferenceIncomeAccountId: account('l10n_lk_420400'),
      accountJournalEarlyPayDiscountLossAccountId: account('l10n_lk_521600'),
      accountJournalEarlyPayDiscountGainAccountId: account('l10n_lk_420500'),
      accountSaleTaxId: tax('l10n_lk_tax_sale_18'),
      accountPurchaseTaxId: tax('l10n_lk_tax_purchase_18'),
      deferredExpenseAccountId: account('l10n_lk_120700'),
      deferredRevenueAccountId: account('l10n_lk_210300'),
      incomeAccountId: account('l10n_lk_410100'),
      expenseAccountId: account('l10n_lk_510200'),
      receivableAccountId: account('l10n_lk_120100'),
      payableAccountId: account('l10n_lk_210100'),
      accountStockValuationId: account('l10n_lk_130400'),
    });
  });

  test('account codes are padded to six digits', () => {
    // _get_lk_template_data, template_lk.py:10-13
    expect(lkChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('pins the bank and cash journals', () => {
    expect(lkChartTemplateDefaults().journals).toEqual({
      // _get_lk_account_journal, template_lk.py:45-54
      bank: { defaultAccountId: account('l10n_lk_110100') },
      cash: {
        name: text({ en_US: 'Cash' }),
        type: literal('cash'),
        defaultAccountId: account('l10n_lk_110200'),
      },
    });
  });

  test('pins the account defaults', () => {
    const accounts = lkChartTemplateDefaults().accounts;
    expect(Object.keys(accounts)).toHaveLength(9);
    expect(accounts).toEqual({
      // _get_lk_account_account, template_lk.py:56-67
      l10n_lk_130400: { accountStockVariationId: account('l10n_lk_510500') },
      l10n_lk_140200: {
        assetDepreciationAccountId: account('l10n_lk_140210'),
        assetExpenseAccountId: account('l10n_lk_610100'),
      },
      l10n_lk_140300: {
        assetDepreciationAccountId: account('l10n_lk_140310'),
        assetExpenseAccountId: account('l10n_lk_610200'),
      },
      l10n_lk_140400: {
        assetDepreciationAccountId: account('l10n_lk_140410'),
        assetExpenseAccountId: account('l10n_lk_610300'),
      },
      l10n_lk_140500: {
        assetDepreciationAccountId: account('l10n_lk_140510'),
        assetExpenseAccountId: account('l10n_lk_610400'),
      },
      l10n_lk_140600: {
        assetDepreciationAccountId: account('l10n_lk_140610'),
        assetExpenseAccountId: account('l10n_lk_610500'),
      },
      l10n_lk_150100: {
        assetDepreciationAccountId: account('l10n_lk_150110'),
        assetExpenseAccountId: account('l10n_lk_610600'),
      },
      l10n_lk_155200: {
        assetDepreciationAccountId: account('l10n_lk_155210'),
        assetExpenseAccountId: account('l10n_lk_610700'),
      },
      l10n_lk_160200: {
        assetDepreciationAccountId: account('l10n_lk_160210'),
        assetExpenseAccountId: account('l10n_lk_610800'),
      },
    });
  });

  test('a target missing from the bundle fails closed', () => {
    const without110600 = LK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_lk_110600');
    const accountError = thrown(() => lkChartTemplateDefaults(without110600));
    expect(accountError).toBeInstanceOf(LkTemplateTargetError);
    expect(accountError.code).toBe('unknown_template_default_target');
    expect(accountError.message).toContain('company.transferAccountId');
    expect(accountError.message).toContain('account.account l10n_lk_110600');

    const withoutSaleTax = LK_TAXES.filter((row) => row.xmlid !== 'l10n_lk_tax_sale_18');
    const taxError = thrown(() => lkChartTemplateDefaults(LK_ACCOUNTS, withoutSaleTax));
    expect(taxError.code).toBe('unknown_template_default_target');
    expect(taxError.message).toContain('company.accountSaleTaxId');

    const countryError = thrown(() => lkChartTemplateDefaults(LK_ACCOUNTS, LK_TAXES, []));
    expect(countryError.code).toBe('unknown_template_default_target');
    expect(countryError.message).toContain('company.accountFiscalCountryId');
    expect(countryError.message).toContain('res.country base.lk');
  });

  test('parent accounts: bank, cash and transfer hang under 110000', () => {
    // template_lk.py:69-76
    expect(lkAccountParentXmlid('1101')).toBe('l10n_lk_110000');
    expect(lkAccountParentXmlid('1102')).toBe('l10n_lk_110000');
    expect(lkAccountParentXmlid('1106')).toBe('l10n_lk_110000');
    expect(lkAccountParentXmlid('1201')).toBeNull();
    expect(lkAccountParentXmlid('1101', 'us')).toBeNull();
  });
});
