import { describe, expect, test } from 'bun:test';

import {
  TN_ACCOUNTS,
  TN_TAX_GROUPS,
  TN_TAXES,
  TnDataError,
  tnChartTemplateDefaults,
  type TnTemplateDefaultValue,
} from '@odoo/addon-l10n-tn';

const literal = (value: string | boolean): TnTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): TnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): TnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): TnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): TnDataError => {
  try {
    run();
  } catch (error) {
    return error as TnDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('tnChartTemplateDefaults (l10n_tn template_tn.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(tnChartTemplateDefaults()).toEqual({
      // _get_tn_template_data, template_tn.py:10-14
      codeDigits: '6',
      company: {
        // _get_tn_res_company, template_tn.py:16-39
        accountFiscalCountryId: country('base.tn'),
        bankAccountCodePrefix: literal('5321'),
        cashAccountCodePrefix: literal('5411'),
        transferAccountCodePrefix: literal('58'),
        accountDefaultPosReceivableAccountId: account('l10n_tn_5411'),
        incomeCurrencyExchangeAccountId: account('l10n_tn_756'),
        expenseCurrencyExchangeAccountId: account('l10n_tn_655'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_tn_609'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_tn_709'),
        defaultCashDifferenceIncomeAccountId: account('l10n_tn_756'),
        defaultCashDifferenceExpenseAccountId: account('l10n_tn_655'),
        accountSaleTaxId: tax('l10n_tn_tax_vat_sale_19'),
        accountPurchaseTaxId: tax('l10n_tn_tax_vat_purchase_19_other_local'),
        expenseAccountId: account('l10n_tn_607'),
        incomeAccountId: account('l10n_tn_707'),
        receivableAccountId: account('l10n_tn_4111'),
        payableAccountId: account('l10n_tn_4011'),
        accountStockValuationId: account('l10n_tn_311'),
      },
      accounts: {
        // _get_tn_account_account, template_tn.py:41-47
        l10n_tn_311: {
          accountStockExpenseId: account('l10n_tn_601'),
          accountStockVariationId: account('l10n_tn_6031'),
        },
      },
    });
  });

  test('every xmlid target is a record of the TN bundle', () => {
    const defaults = tnChartTemplateDefaults();
    const accountXmlids = new Set(TN_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(TN_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      TN_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = TN_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_tn_4011');
    const error = thrown(() => tnChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(TnDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_tn_4011');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSale19 = TN_TAXES.filter((row) => row.xmlid !== 'l10n_tn_tax_vat_sale_19');
    const error = thrown(() => tnChartTemplateDefaults(TN_ACCOUNTS, withoutSale19));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_tn_tax_vat_sale_19');
  });

  test('a stock account target missing from the bundle fails closed', () => {
    const withoutStockVariation = TN_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_tn_6031');
    const error = thrown(() => tnChartTemplateDefaults(withoutStockVariation));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.l10n_tn_311.accountStockVariationId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => tnChartTemplateDefaults(TN_ACCOUNTS, TN_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.tn');
  });
});
