import { describe, expect, test } from 'bun:test';

import {
  GE_ACCOUNTS,
  GE_TAXES,
  GE_TAX_GROUPS,
  GeDataError,
  geChartTemplateDefaults,
  type GeTemplateDefaultValue,
} from '@odoo/addon-l10n-ge';

const literal = (value: string | boolean): GeTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): GeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): GeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): GeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): GeDataError => {
  try {
    run();
  } catch (error) {
    return error as GeDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('geChartTemplateDefaults (l10n_ge template_ge.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(geChartTemplateDefaults()).toEqual({
      // _get_ge_template_data, template_ge.py:54-59
      name: { en_US: 'Georgian Chart of Accounts (IFRS)' },
      codeDigits: '6',
      // _get_ge_res_company, template_ge.py:24-52
      company: {
        accountSaleTaxId: tax('ge_vat_sale_18'),
        accountPurchaseTaxId: tax('ge_vat_purchase_18'),
        accountFiscalCountryId: country('base.ge'),
        bankAccountCodePrefix: literal('120'),
        transferAccountId: account('ge_account_100001'),
        accountJournalSuspenseAccountId: account('ge_account_120210'),
        receivableAccountId: account('ge_account_140110'),
        accountDefaultPosReceivableAccountId: account('ge_account_140120'),
        accountProductionWipAccountId: account('ge_account_160230'),
        accountProductionWipOverheadAccountId: account('ge_account_160610'),
        accountStockValuationId: account('ge_account_161003'),
        deferredExpenseAccountId: account('ge_account_170910'),
        payableAccountId: account('ge_account_310110'),
        deferredRevenueAccountId: account('ge_account_310610'),
        incomeAccountId: account('ge_account_611101'),
        accountJournalEarlyPayDiscountLossAccountId: account('ge_account_710400'),
        expenseAccountId: account('ge_account_749000'),
        incomeCurrencyExchangeAccountId: account('ge_account_810110'),
        defaultCashDifferenceIncomeAccountId: account('ge_account_810210'),
        accountJournalEarlyPayDiscountGainAccountId: account('ge_account_810710'),
        expenseCurrencyExchangeAccountId: account('ge_account_820110'),
        defaultCashDifferenceExpenseAccountId: account('ge_account_820210'),
        taxExigibility: literal(true),
      },
      // _get_ge_coa_account_account, template_ge.py:16-22
      accounts: {
        ge_account_161003: { accountStockVariationId: account('ge_account_820510') },
      },
      // _get_ge_account_journal, template_ge.py:8-14
      journals: {
        bank: { defaultAccountId: account('ge_account_120110') },
      },
      // _get_account_parent_xmlid, template_ge.py:61-67
      accountParentXmlids: { '120': 'ge_account_120000' },
    });
  });

  test('every xmlid target is a record of the GE bundle', () => {
    const defaults = geChartTemplateDefaults();
    const accountXmlids = new Set(GE_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(GE_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      GE_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
    for (const fields of Object.values(defaults.accounts)) {
      for (const value of Object.values(fields)) {
        if (value.kind === 'ref') expect(accountXmlids.has(value.xmlid)).toBe(true);
      }
    }
    for (const fields of Object.values(defaults.journals)) {
      for (const value of Object.values(fields)) {
        if (value.kind === 'ref') expect(accountXmlids.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = GE_ACCOUNTS.filter((row) => row.xmlid !== 'ge_account_310110');
    const error = thrown(() => geChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(GeDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account ge_account_310110');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = GE_TAXES.filter((row) => row.xmlid !== 'ge_vat_sale_18');
    const error = thrown(() => geChartTemplateDefaults(GE_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax ge_vat_sale_18');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => geChartTemplateDefaults(GE_ACCOUNTS, GE_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.ge');
  });

  test('a parent-prefix account missing from the bundle fails closed', () => {
    const withoutParent = GE_ACCOUNTS.filter((row) => row.xmlid !== 'ge_account_120000');
    const error = thrown(() => geChartTemplateDefaults(withoutParent));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accountParentXmlids.120');
    expect(error.message).toContain('account.account ge_account_120000');
  });
});
