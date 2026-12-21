import { describe, expect, test } from 'bun:test';

import {
  KH_ACCOUNTS,
  KH_TAXES,
  KH_TAX_GROUPS,
  KhTemplateError,
  khChartTemplateDefaults,
  type KhTemplateDefaultValue,
} from '@odoo/addon-l10n-kh';

const literal = (value: string | boolean): KhTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US?: string }): KhTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): KhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): KhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): KhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

function thrown(run: () => unknown): KhTemplateError {
  try {
    run();
  } catch (error) {
    return error as KhTemplateError;
  }
  throw new Error('expected the mapping to throw');
}

describe('khChartTemplateDefaults (l10n_kh template_kh.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(khChartTemplateDefaults()).toEqual({
      codeDigits: '5',
      company: {
        // _get_kh_res_company, template_kh.py:19-40
        accountFiscalCountryId: country('base.kh'),
        bankAccountCodePrefix: literal('1090'),
        cashAccountCodePrefix: literal('1080'),
        transferAccountCodePrefix: literal('1100'),
        transferAccountId: account('l10n_kh_account_10902'),
        accountDefaultPosReceivableAccountId: account('l10n_kh_account_10501'),
        incomeCurrencyExchangeAccountId: account('l10n_kh_account_42800'),
        expenseCurrencyExchangeAccountId: account('l10n_kh_account_61700'),
        accountJournalSuspenseAccountId: account('l10n_kh_account_10901'),
        defaultCashDifferenceExpenseAccountId: account('l10n_kh_account_61910'),
        defaultCashDifferenceIncomeAccountId: account('l10n_kh_account_42910'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_kh_account_61900'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_kh_account_42900'),
        accountSaleTaxId: tax('l10n_kh_tax_sale_10_m_t'),
        accountPurchaseTaxId: tax('l10n_kh_tax_purchase_10_m'),
        deferredExpenseAccountId: account('l10n_kh_account_10700'),
        deferredRevenueAccountId: account('l10n_kh_account_20500'),
        expenseAccountId: account('l10n_kh_account_50100'),
        incomeAccountId: account('l10n_kh_account_40100'),
        receivableAccountId: account('l10n_kh_account_10500'),
        payableAccountId: account('l10n_kh_account_20300'),
        accountStockValuationId: account('l10n_kh_account_10200'),
      },
      journals: {
        // _get_kh_account_journal, template_kh.py:44-53
        bank: { defaultAccountId: account('l10n_kh_account_10900') },
        cash: {
          name: text({ en_US: 'Cash' }),
          type: literal('cash'),
          defaultAccountId: account('l10n_kh_account_10800'),
        },
      },
    });
  });

  test('every xmlid target is a record of the KH bundle', () => {
    const defaults = khChartTemplateDefaults();
    const accountXmlids = new Set(KH_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(KH_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      KH_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = KH_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_kh_account_20300');
    const error = thrown(() => khChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(KhTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_kh_account_20300');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = KH_TAXES.filter((row) => row.xmlid !== 'l10n_kh_tax_sale_10_m_t');
    const error = thrown(() => khChartTemplateDefaults(KH_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_kh_tax_sale_10_m_t');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutCash = KH_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_kh_account_10800');
    const error = thrown(() => khChartTemplateDefaults(withoutCash));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.cash.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => khChartTemplateDefaults(KH_ACCOUNTS, KH_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.kh');
  });
});
