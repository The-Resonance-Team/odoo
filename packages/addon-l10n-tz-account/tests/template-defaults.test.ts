import { describe, expect, test } from 'bun:test';

import {
  TZ_ACCOUNTS,
  TZ_TAXES,
  TzTemplateDefaultError,
  tzChartTemplateDefaults,
  type TzTemplateDefaultValue,
} from '@odoo/addon-l10n-tz-account';

const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): TzTemplateDefaultValue => ({ kind: 'ref', model, xmlid });
const literal = (value: string): TzTemplateDefaultValue => ({ kind: 'literal', value });

const companyDefaults: Record<string, TzTemplateDefaultValue> = {
  accountFiscalCountryId: ref('res.country', 'base.tz'),
  cashAccountCodePrefix: literal('101'),
  bankAccountCodePrefix: literal('103'),
  transferAccountCodePrefix: literal('105'),
  accountDefaultPosReceivableAccountId: ref('account.account', 'tz_155'),
  incomeCurrencyExchangeAccountId: ref('account.account', 'tz_671'),
  expenseCurrencyExchangeAccountId: ref('account.account', 'tz_672'),
  deferredRevenueAccountId: ref('account.account', 'tz_181'),
  deferredExpenseAccountId: ref('account.account', 'tz_342'),
  accountSaleTaxId: ref('account.tax', 'VAT_S_TAXABLE_18'),
  accountPurchaseTaxId: ref('account.tax', 'VAT_P_TAXABLE_18'),
  expenseAccountId: ref('account.account', 'tz_510'),
  incomeAccountId: ref('account.account', 'tz_400'),
  receivableAccountId: ref('account.account', 'tz_190'),
  payableAccountId: ref('account.account', 'tz_311'),
  accountStockValuationId: ref('account.account', 'tz_172'),
};

describe('tzChartTemplateDefaults (template_tz.py)', () => {
  test('code_digits is 4', () => {
    expect(tzChartTemplateDefaults().codeDigits).toBe('4');
  });

  test('_get_tz_res_company maps every field to its xmlid', () => {
    const defaults = tzChartTemplateDefaults();
    expect(Object.keys(defaults.company).sort()).toEqual(Object.keys(companyDefaults).sort());
    for (const [field, value] of Object.entries(companyDefaults)) {
      expect(defaults.company[field]).toEqual(value);
    }
  });

  test('_get_tz_account_account maps tz_172 to tz_521', () => {
    expect(tzChartTemplateDefaults().accounts).toEqual({
      tz_172: { accountStockVariationId: ref('account.account', 'tz_521') },
    });
  });

  test('every reference resolves in the shipped bundle', () => {
    const defaults = tzChartTemplateDefaults();
    const accountXmlids = new Set(TZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(TZ_TAXES.map((row) => row.xmlid));
    const all = [defaults.company, ...Object.values(defaults.accounts)];
    for (const fields of all) {
      for (const value of Object.values(fields)) {
        if (value.kind !== 'ref') continue;
        if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
        if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
        if (value.model === 'res.country') expect(value.xmlid).toBe('base.tz');
      }
    }
  });

  test('a bundle missing a target throws a typed error instead of a dangling ref', () => {
    const without521 = TZ_ACCOUNTS.filter((row) => row.xmlid !== 'tz_521');
    expect(() => tzChartTemplateDefaults(without521)).toThrow(TzTemplateDefaultError);
    expect(() => tzChartTemplateDefaults(without521)).toThrow(
      /unknown_template_default_target: account\.tz_172\.accountStockVariationId/,
    );
    try {
      tzChartTemplateDefaults(without521);
    } catch (error) {
      expect((error as TzTemplateDefaultError).code).toBe('unknown_template_default_target');
    }
  });
});
