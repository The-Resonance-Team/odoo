import { describe, expect, test } from 'bun:test';

import {
  MR_ACCOUNTS,
  MR_CODE_DIGITS,
  MR_TAXES,
  MR_TAX_GROUPS,
  MrLoadError,
  mrAccountCode,
  mrChartTemplateDefaults,
  type MrTemplateDefaultValue,
} from '@odoo/addon-l10n-mr';

const literal = (value: string | boolean): MrTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): MrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): MrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});
const depreciation = (depreciationXmlid: string) => ({
  assetDepreciationAccountId: account(depreciationXmlid),
  assetExpenseAccountId: account('mr_68012'),
});

const thrown = (run: () => unknown): MrLoadError => {
  try {
    run();
  } catch (error) {
    return error as MrLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('mrChartTemplateDefaults (l10n_mr template_mr.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(mrChartTemplateDefaults()).toEqual({
      codeDigits: '8',
      company: {
        // _get_mr_res_company, template_mr.py:17-31
        accountFiscalCountryId: country('base.mr'),
        bankAccountCodePrefix: literal('5500'),
        cashAccountCodePrefix: literal('5600'),
        transferAccountCodePrefix: literal('58'),
        incomeCurrencyExchangeAccountId: account('mr_7780'),
        expenseCurrencyExchangeAccountId: account('mr_6780'),
        accountSaleTaxId: tax('vat_out_10_16'),
        accountPurchaseTaxId: tax('vat_in_60_16'),
        expenseAccountId: account('mr_6000'),
        incomeAccountId: account('mr_7000'),
        receivableAccountId: account('mr_4150'),
        payableAccountId: account('mr_4050'),
      },
      accounts: {
        // _get_mr_account_account, template_mr.py:36-50
        mr_210681: depreciation('mr_2811'),
        mr_2120: depreciation('mr_2812'),
        mr_21205: depreciation('mr_2812'),
        mr_21208: depreciation('mr_2813'),
        mr_2122: depreciation('mr_28122'),
        mr_2125: depreciation('mr_28125'),
        mr_2140: depreciation('mr_2814'),
        mr_2150: depreciation('mr_2815'),
        mr_2160: depreciation('mr_2816'),
        mr_2170: depreciation('mr_2817'),
        mr_2180: depreciation('mr_2818'),
        mr_2181: depreciation('mr_28181'),
        mr_2182: depreciation('mr_28182'),
        mr_2183: depreciation('mr_28183'),
        mr_2200: depreciation('mr_2820'),
      },
    });
  });

  test('every xmlid target, including the configured accounts, is in the bundle', () => {
    const defaults = mrChartTemplateDefaults();
    const accountXmlids = new Set(MR_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(MR_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      MR_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const [xmlid, fields] of Object.entries(defaults.accounts)) {
      expect(accountXmlids.has(xmlid)).toBe(true);
      for (const value of Object.values(fields)) {
        if (value.kind !== 'ref') continue;
        expect(value.model).toBe('account.account');
        expect(accountXmlids.has(value.xmlid)).toBe(true);
      }
    }
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('the accounts configured with depreciation are exactly the bundle assets with a model', () => {
    const configured = Object.keys(mrChartTemplateDefaults().accounts).sort();
    const assets = MR_ACCOUNTS.filter((row) => row.depreciationModelXmlid !== null)
      .map((row) => row.xmlid)
      .sort();
    expect(configured).toEqual(assets);
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutMr4150 = MR_ACCOUNTS.filter((row) => row.xmlid !== 'mr_4150');
    const error = thrown(() => mrChartTemplateDefaults(withoutMr4150));
    expect(error).toBeInstanceOf(MrLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.receivableAccountId');
    expect(error.message).toContain('account.account mr_4150');
  });

  test('a configured account key missing from the bundle fails closed', () => {
    const withoutMr2120 = MR_ACCOUNTS.filter((row) => row.xmlid !== 'mr_2120');
    const error = thrown(() => mrChartTemplateDefaults(withoutMr2120));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.mr_2120');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = MR_TAXES.filter((row) => row.xmlid !== 'vat_out_10_16');
    const error = thrown(() => mrChartTemplateDefaults(MR_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax vat_out_10_16');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => mrChartTemplateDefaults(MR_ACCOUNTS, MR_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mr');
  });
});

describe('mrAccountCode (code_digits 8)', () => {
  test('zero-pads on the right to eight characters', () => {
    expect(MR_CODE_DIGITS).toBe(8);
    expect(mrAccountCode('4150')).toBe('41500000');
    expect(mrAccountCode('210681')).toBe('21068100');
    expect(mrAccountCode('58000001')).toBe('58000001');
    expect(mrAccountCode('123456789')).toBe('123456789');
    expect(mrAccountCode('')).toBe('00000000');
  });
});
