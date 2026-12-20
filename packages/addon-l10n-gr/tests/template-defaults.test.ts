import { describe, expect, test } from 'bun:test';

import {
  GR_ACCOUNTS,
  GR_TAXES,
  GR_TAX_GROUPS,
  GrDataError,
  grChartTemplateDefaults,
  type GrTemplateDefaultValue,
} from '@odoo/addon-l10n-gr';

const literal = (value: string): GrTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): GrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): GrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): GrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): GrDataError => {
  try {
    run();
  } catch (error) {
    return error as GrDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('grChartTemplateDefaults (l10n_gr template_gr.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(grChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_gr_res_company, template_gr.py:18-36
        accountFiscalCountryId: country('base.gr'),
        bankAccountCodePrefix: literal('38.00.0'),
        cashAccountCodePrefix: literal('38.00.0'),
        transferAccountCodePrefix: literal('38.00.0'),
        accountDefaultPosReceivableAccountId: account('l10n_gr_38_01'),
        incomeCurrencyExchangeAccountId: account('l10n_gr_73_01_01'),
        expenseCurrencyExchangeAccountId: account('l10n_gr_62_01_01'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_gr_64_12_01'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_gr_70_01_03'),
        defaultCashDifferenceIncomeAccountId: account('l10n_gr_71_06'),
        defaultCashDifferenceExpenseAccountId: account('l10n_gr_64_14'),
        accountSaleTaxId: tax('l10n_gr_tax_s24_G'),
        accountPurchaseTaxId: tax('l10n_gr_tax_p24_G'),
        expenseAccountId: account('l10n_gr_64_01_01_01'),
        incomeAccountId: account('l10n_gr_70_01_01'),
        receivableAccountId: account('l10n_gr_30_01_01_01'),
        payableAccountId: account('l10n_gr_50_01_01'),
      },
    });
  });

  test('every xmlid target is a record of the GR bundle', () => {
    const defaults = grChartTemplateDefaults();
    const accountXmlids = new Set(GR_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(GR_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      GR_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = GR_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_gr_50_01_01');
    const error = thrown(() => grChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(GrDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_gr_50_01_01');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = GR_TAXES.filter((row) => row.xmlid !== 'l10n_gr_tax_s24_G');
    const error = thrown(() => grChartTemplateDefaults(GR_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_gr_tax_s24_G');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => grChartTemplateDefaults(GR_ACCOUNTS, GR_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.gr');
  });
});
