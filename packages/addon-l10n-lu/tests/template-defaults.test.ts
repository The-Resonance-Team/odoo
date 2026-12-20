import { describe, expect, test } from 'bun:test';

import {
  LU_ACCOUNTS,
  LU_CODE_DIGITS,
  LU_TAXES,
  LU_TAX_GROUPS,
  LuTemplateError,
  luAccountCode,
  luChartTemplateDefaults,
} from '@odoo/addon-l10n-lu';

describe('l10n_lu chart template defaults (template_lu.py)', () => {
  test('code_digits is 6 and account codes are zero-filled to it', () => {
    expect(LU_CODE_DIGITS).toBe('6');
    expect(luChartTemplateDefaults().codeDigits).toBe('6');
    // f'{code:<06}': left-aligned, zero fill (chart_template.py:548-553).
    expect(luAccountCode('101')).toBe('101000');
    expect(luAccountCode('61333')).toBe('613330');
    expect(luAccountCode('106141')).toBe('106141');
    expect(luAccountCode('1234567')).toBe('1234567');
  });

  test('the company mapping is the 17 values of _get_lu_res_company', () => {
    const { company } = luChartTemplateDefaults();
    expect(Object.keys(company)).toHaveLength(17);
    expect(company['account_fiscal_country_id']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.lu',
    });
    expect(company['bank_account_code_prefix']).toEqual({ kind: 'literal', value: '513' });
    expect(company['cash_account_code_prefix']).toEqual({ kind: 'literal', value: '516' });
    expect(company['transfer_account_code_prefix']).toEqual({ kind: 'literal', value: '517' });
    expect(company['account_sale_tax_id']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'lu_2015_tax_VP-PA-17',
    });
    expect(company['account_purchase_tax_id']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'lu_2015_tax_AP-PA-17',
    });
    expect(company['income_account_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'lu_2020_account_703001',
    });
    expect(company['account_stock_valuation_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'lu_2011_account_301',
    });
  });

  test('sale and purchase journals both use refund sequences', () => {
    const { journals } = luChartTemplateDefaults();
    expect(journals).toEqual({
      sale: { refund_sequence: { kind: 'literal', value: true } },
      purchase: { refund_sequence: { kind: 'literal', value: true } },
    });
  });

  test('every reference resolves in the shipped bundle', () => {
    const defaults = luChartTemplateDefaults();
    const accounts = new Set(LU_ACCOUNTS.map((a) => a.xmlid));
    const taxes = new Set(LU_TAXES.map((t) => t.xmlid));
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accounts.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxes.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(value.xmlid).toBe('base.lu');
    }
  });

  test('a bundle missing a target fails closed', () => {
    const missingAccount = LU_ACCOUNTS.filter((a) => a.xmlid !== 'lu_2011_account_40111');
    expect(() => luChartTemplateDefaults(missingAccount)).toThrow(LuTemplateError);
    try {
      luChartTemplateDefaults(missingAccount);
    } catch (error) {
      expect(error).toBeInstanceOf(LuTemplateError);
      expect((error as LuTemplateError).code).toBe('unknown_template_default_target');
      expect((error as LuTemplateError).message).toContain(
        'account_default_pos_receivable_account_id',
      );
    }
    const missingTax = LU_TAXES.filter((t) => t.xmlid !== 'lu_2015_tax_VP-PA-17');
    expect(() => luChartTemplateDefaults(LU_ACCOUNTS, missingTax)).toThrow(LuTemplateError);
    const noCountry = LU_TAX_GROUPS.map((g) => ({ ...g, countryCode: null }));
    expect(() => luChartTemplateDefaults(LU_ACCOUNTS, LU_TAXES, noCountry)).toThrow(
      LuTemplateError,
    );
  });
});
