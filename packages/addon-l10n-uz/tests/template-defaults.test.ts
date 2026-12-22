import { describe, expect, test } from 'bun:test';

import {
  UZ_ACCOUNTS,
  UZ_TAX_GROUPS,
  UZ_TAXES,
  UzLoadError,
  uzChartTemplateDefaults,
  type UzTemplateDefaultValue,
} from '@odoo/addon-l10n-uz';

const literal = (value: string | boolean): UzTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): UzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): UzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): UzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): UzLoadError => {
  try {
    run();
  } catch (error) {
    return error as UzLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('uzChartTemplateDefaults (l10n_uz template_uz.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(uzChartTemplateDefaults()).toEqual({
      codeDigits: 4,
      company: {
        // _get_uz_res_company, template_uz.py:16-34
        accountFiscalCountryId: country('base.uz'),
        accountJournalSuspenseAccountId: account('uz5120'),
        accountSaleTaxId: tax('l10n_uz_tax_sale_12'),
        accountPurchaseTaxId: tax('l10n_uz_tax_purchase_12'),
        bankAccountCodePrefix: literal('511'),
        cashAccountCodePrefix: literal('501'),
        deferredExpenseAccountId: account('uz3290'),
        deferredRevenueAccountId: account('uz6230'),
        expenseAccountId: account('uz9120'),
        incomeAccountId: account('uz9020'),
        expenseCurrencyExchangeAccountId: account('uz9620'),
        incomeCurrencyExchangeAccountId: account('uz9540'),
        receivableAccountId: account('uz4010'),
        payableAccountId: account('uz6010'),
        transferAccountId: account('uz5710'),
        accountJournalEarlyPayDiscountLossAccountId: account('uz9050'),
      },
    });
  });

  test('every xmlid target is a record of the UZ bundle', () => {
    const defaults = uzChartTemplateDefaults();
    const accountXmlids = new Set(UZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(UZ_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      UZ_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutUz6010 = UZ_ACCOUNTS.filter((row) => row.xmlid !== 'uz6010');
    const error = thrown(() => uzChartTemplateDefaults(withoutUz6010));
    expect(error).toBeInstanceOf(UzLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account uz6010');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = UZ_TAXES.filter((row) => row.xmlid !== 'l10n_uz_tax_sale_12');
    const error = thrown(() => uzChartTemplateDefaults(UZ_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_uz_tax_sale_12');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => uzChartTemplateDefaults(UZ_ACCOUNTS, UZ_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.uz');
  });
});
