import { describe, expect, test } from 'bun:test';

import {
  BO_ACCOUNTS,
  BO_TAXES,
  BO_TAX_GROUPS,
  BoTemplateError,
  boChartTemplateDefaults,
  type BoTemplateDefaultValue,
} from '@odoo/addon-l10n-bo';

const literal = (value: string | boolean): BoTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): BoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): BoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): BoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BoTemplateError => {
  try {
    run();
  } catch (error) {
    return error as BoTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('boChartTemplateDefaults (l10n_bo template_bo.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(boChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_bo_res_company, template_bo.py:19-37
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.bo'),
        bankAccountCodePrefix: literal('11130'),
        cashAccountCodePrefix: literal('11110'),
        transferAccountCodePrefix: literal('11110'),
        accountDefaultPosReceivableAccountId: account('l10n_bo_11211'),
        incomeCurrencyExchangeAccountId: account('l10n_bo_4303'),
        expenseCurrencyExchangeAccountId: account('l10n_bo_5602'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_bo_5104'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_bo_4102'),
        defaultCashDifferenceIncomeAccountId: account('l10n_bo_4301'),
        defaultCashDifferenceExpenseAccountId: account('l10n_bo_5601'),
        accountSaleTaxId: tax('l10n_bo_iva_13_sale'),
        accountPurchaseTaxId: tax('l10n_bo_iva_13_purchase'),
        incomeAccountId: account('l10n_bo_4101'),
        expenseAccountId: account('l10n_bo_53008'),
        receivableAccountId: account('l10n_bo_1121'),
        payableAccountId: account('l10n_bo_2121'),
        accountStockValuationId: account('l10n_bo_1133'),
      },
      accounts: {
        // _get_bo_account_account, template_bo.py:43-47
        l10n_bo_1133: {
          accountStockExpenseId: account('l10n_bo_53008'),
          accountStockVariationId: account('l10n_bo_5106'),
        },
      },
    });
  });

  test('every xmlid target is a record of the BO bundle', () => {
    const defaults = boChartTemplateDefaults();
    const accountXmlids = new Set(BO_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(BO_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      BO_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const withoutReceivable = BO_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_bo_1121');
    const error = thrown(() => boChartTemplateDefaults(withoutReceivable));
    expect(error).toBeInstanceOf(BoTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.receivableAccountId');
    expect(error.message).toContain('account.account l10n_bo_1121');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = BO_TAXES.filter((row) => row.xmlid !== 'l10n_bo_iva_13_sale');
    const error = thrown(() => boChartTemplateDefaults(BO_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_bo_iva_13_sale');
  });

  test('an account override target missing from the bundle fails closed', () => {
    const withoutVariation = BO_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_bo_5106');
    const error = thrown(() => boChartTemplateDefaults(withoutVariation));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.l10n_bo_1133.accountStockVariationId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => boChartTemplateDefaults(BO_ACCOUNTS, BO_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bo');
  });
});
