import { describe, expect, test } from 'bun:test';

import {
  BG_ACCOUNTS,
  BG_TAX_GROUPS,
  BG_TAXES,
  BgError,
  bgChartTemplateDefaults,
  type BgTemplateDefaultValue,
} from '@odoo/addon-l10n-bg';

const literal = (value: string): BgTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): BgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): BgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): BgTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BgError => {
  try {
    run();
  } catch (error) {
    return error as BgError;
  }
  throw new Error('expected the mapping to throw');
};

describe('bgChartTemplateDefaults (l10n_bg template_bg.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(bgChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_bg_res_company, template_bg.py:19-33
        accountFiscalCountryId: country('base.bg'),
        bankAccountCodePrefix: literal('503'),
        cashAccountCodePrefix: literal('501'),
        transferAccountCodePrefix: literal('430'),
        incomeCurrencyExchangeAccountId: account('l10n_bg_624'),
        expenseCurrencyExchangeAccountId: account('l10n_bg_624'),
        accountSaleTaxId: tax('l10n_bg_sale_vat_20'),
        accountPurchaseTaxId: tax('l10n_bg_purchase_vat_20_ftc'),
        accountDefaultPosReceivableAccountId: account('l10n_bg_4111'),
        defaultCashDifferenceIncomeAccountId: account('l10n_bg_791001'),
        defaultCashDifferenceExpenseAccountId: account('l10n_bg_691001'),
        expenseAccountId: account('l10n_bg_601'),
        incomeAccountId: account('l10n_bg_701'),
        receivableAccountId: account('l10n_bg_411'),
        payableAccountId: account('l10n_bg_401'),
      },
    });
  });

  test('every xmlid target is a record of the BG bundle', () => {
    const defaults = bgChartTemplateDefaults();
    const accountXmlids = new Set(BG_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(BG_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      BG_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = BG_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_bg_401');
    const error = thrown(() => bgChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(BgError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_bg_401');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleVat = BG_TAXES.filter((row) => row.xmlid !== 'l10n_bg_sale_vat_20');
    const error = thrown(() => bgChartTemplateDefaults(BG_ACCOUNTS, withoutSaleVat));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_bg_sale_vat_20');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => bgChartTemplateDefaults(BG_ACCOUNTS, BG_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bg');
  });
});
