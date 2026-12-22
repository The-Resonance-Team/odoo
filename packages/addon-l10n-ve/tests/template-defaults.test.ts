import { describe, expect, test } from 'bun:test';

import {
  VE_ACCOUNTS,
  VE_TAX_GROUPS,
  VE_TAXES,
  VeLoadError,
  veChartTemplateDefaults,
  type VeTemplateDefaultValue,
} from '@odoo/addon-l10n-ve';

const literal = (value: string | boolean): VeTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): VeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): VeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): VeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): VeLoadError => {
  try {
    run();
  } catch (error) {
    return error as VeLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('veChartTemplateDefaults (l10n_ve template_ve.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(veChartTemplateDefaults()).toEqual({
      codeDigits: '7',
      company: {
        // _get_ve_res_company, template_ve.py:19-32
        accountFiscalCountryId: country('base.ve'),
        bankAccountCodePrefix: literal('1113'),
        cashAccountCodePrefix: literal('1111'),
        transferAccountCodePrefix: literal('1129003'),
        accountDefaultPosReceivableAccountId: account('account_activa_account_1122003'),
        incomeCurrencyExchangeAccountId: account('account_activa_account_9212003'),
        expenseCurrencyExchangeAccountId: account('account_activa_account_9113006'),
        accountSaleTaxId: tax('tax3sale'),
        accountPurchaseTaxId: tax('tax3purchase'),
        expenseAccountId: account('account_activa_account_7151001'),
        incomeAccountId: account('account_activa_account_5111001'),
        receivableAccountId: account('account_activa_account_1122001'),
        payableAccountId: account('account_activa_account_2122001'),
        accountStockValuationId: account('account_activa_account_1131002'),
      },
      accounts: {
        // _get_ve_account_account, template_ve.py:39-41
        account_activa_account_1131002: {
          accountStockVariationId: account('account_activa_account_6121000'),
        },
      },
    });
  });

  test('every xmlid target is a record of the VE bundle', () => {
    const defaults = veChartTemplateDefaults();
    const accountXmlids = new Set(VE_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(VE_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      VE_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const withoutPosReceivable = VE_ACCOUNTS.filter(
      (row) => row.xmlid !== 'account_activa_account_1122003',
    );
    const error = thrown(() => veChartTemplateDefaults(withoutPosReceivable));
    expect(error).toBeInstanceOf(VeLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account account_activa_account_1122003');
  });

  test('a sale tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = VE_TAXES.filter((row) => row.xmlid !== 'tax3sale');
    const error = thrown(() => veChartTemplateDefaults(VE_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tax3sale');
  });

  test('a purchase tax target missing from the bundle fails closed', () => {
    const withoutPurchaseTax = VE_TAXES.filter((row) => row.xmlid !== 'tax3purchase');
    const error = thrown(() => veChartTemplateDefaults(VE_ACCOUNTS, withoutPurchaseTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax tax3purchase');
  });

  test('an account override target missing from the bundle fails closed', () => {
    const withoutStockVariation = VE_ACCOUNTS.filter(
      (row) => row.xmlid !== 'account_activa_account_6121000',
    );
    const error = thrown(() => veChartTemplateDefaults(withoutStockVariation));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain(
      'account.account_activa_account_1131002.accountStockVariationId',
    );
    expect(error.message).toContain('account.account account_activa_account_6121000');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => veChartTemplateDefaults(VE_ACCOUNTS, VE_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.ve');
  });
});
