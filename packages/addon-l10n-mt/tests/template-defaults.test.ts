import { describe, expect, test } from 'bun:test';

import {
  MT_ACCOUNTS,
  MT_TAXES,
  MT_TAX_GROUPS,
  MtDataError,
  mtChartTemplateDefaults,
  type MtTemplateDefaultValue,
} from '@odoo/addon-l10n-mt';

const literal = (value: string): MtTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): MtTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

describe('MT chart-template defaults (template_mt.py:9-33)', () => {
  test('code_digits is 6', () => {
    expect(mtChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('company mapping equals _get_mt_res_company', () => {
    expect(mtChartTemplateDefaults().company).toEqual({
      accountFiscalCountryId: ref('res.country', 'base.mt'),
      bankAccountCodePrefix: literal('2150'),
      cashAccountCodePrefix: literal('2155'),
      transferAccountCodePrefix: literal('2300'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'mt_2040'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'mt_5400'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'mt_5540'),
      accountSaleTaxId: ref('account.tax', 'VAT_S_IN_MT_18_G'),
      accountPurchaseTaxId: ref('account.tax', 'VAT_P_IN_MT_18_G'),
      expenseAccountId: ref('account.account', 'mt_5550'),
      incomeAccountId: ref('account.account', 'mt_5000'),
      receivableAccountId: ref('account.account', 'mt_2050'),
      payableAccountId: ref('account.account', 'mt_3100'),
    });
  });

  test('every shipped default target resolves', () => {
    const defaults = mtChartTemplateDefaults();
    const refs = Object.values(defaults.company).filter((v) => v.kind === 'ref');
    expect(refs).toHaveLength(10);
    expect(MT_ACCOUNTS.some((a) => a.xmlid === 'mt_2040')).toBe(true);
    expect(MT_TAXES.some((t) => t.xmlid === 'VAT_S_IN_MT_18_G')).toBe(true);
    expect(MT_TAX_GROUPS.every((g) => g.countryCode === 'MT')).toBe(true);
  });

  test('a missing account fails closed', () => {
    const accounts = MT_ACCOUNTS.filter((a) => a.xmlid !== 'mt_5000');
    expect(() => mtChartTemplateDefaults(accounts)).toThrow(MtDataError);
    try {
      mtChartTemplateDefaults(accounts);
    } catch (error) {
      expect((error as MtDataError).code).toBe('unknown_template_default_target');
      expect((error as MtDataError).message).toContain('company.incomeAccountId');
    }
  });

  test('a missing tax fails closed', () => {
    const taxes = MT_TAXES.filter((t) => t.xmlid !== 'VAT_P_IN_MT_18_G');
    expect(() => mtChartTemplateDefaults(MT_ACCOUNTS, taxes)).toThrow(MtDataError);
  });

  test('a missing country fails closed', () => {
    expect(() => mtChartTemplateDefaults(MT_ACCOUNTS, MT_TAXES, [])).toThrow(MtDataError);
    try {
      mtChartTemplateDefaults(MT_ACCOUNTS, MT_TAXES, []);
    } catch (error) {
      expect((error as MtDataError).message).toContain('company.accountFiscalCountryId');
    }
  });
});
