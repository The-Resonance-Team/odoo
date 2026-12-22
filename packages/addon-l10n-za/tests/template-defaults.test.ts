import { describe, expect, test } from 'bun:test';

import {
  ZA_ACCOUNTS,
  ZA_TAX_GROUPS,
  ZA_TAXES,
  ZaTemplateError,
  zaChartTemplateDefaults,
  type ZaTemplateDefaultValue,
} from '@odoo/addon-l10n-za';

const literal = (value: string | boolean): ZaTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): ZaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): ZaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): ZaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): ZaTemplateError => {
  try {
    run();
  } catch (error) {
    return error as ZaTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('zaChartTemplateDefaults (l10n_za template_za.py)', () => {
  test('_get_za_template_data: code_digits is 6', () => {
    expect(zaChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('pins every res.company default with its xmlid target', () => {
    expect(zaChartTemplateDefaults().company).toEqual({
      // _get_za_res_company, template_za.py:19-35
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: country('base.za'),
      bankAccountCodePrefix: literal('1200'),
      cashAccountCodePrefix: literal('1250'),
      transferAccountCodePrefix: literal('1010'),
      accountDefaultPosReceivableAccountId: account('110030'),
      incomeCurrencyExchangeAccountId: account('500100'),
      expenseCurrencyExchangeAccountId: account('610340'),
      defaultCashDifferenceIncomeAccountId: account('500110'),
      defaultCashDifferenceExpenseAccountId: account('610460'),
      accountSaleTaxId: tax('ST1'),
      accountPurchaseTaxId: tax('PT15'),
      expenseAccountId: account('600010'),
      incomeAccountId: account('500010'),
      receivableAccountId: account('110010'),
      payableAccountId: account('220010'),
      accountStockValuationId: account('100020'),
    });
  });

  test('every xmlid target is a record of the ZA bundle', () => {
    const defaults = zaChartTemplateDefaults();
    const accountXmlids = new Set(ZA_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(ZA_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      ZA_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const without110030 = ZA_ACCOUNTS.filter((row) => row.xmlid !== '110030');
    const error = thrown(() => zaChartTemplateDefaults(without110030));
    expect(error).toBeInstanceOf(ZaTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account 110030');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutPt15 = ZA_TAXES.filter((row) => row.xmlid !== 'PT15');
    const error = thrown(() => zaChartTemplateDefaults(ZA_ACCOUNTS, withoutPt15));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax PT15');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => zaChartTemplateDefaults(ZA_ACCOUNTS, ZA_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.za');
  });
});
