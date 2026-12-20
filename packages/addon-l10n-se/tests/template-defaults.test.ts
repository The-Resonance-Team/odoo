import { describe, expect, test } from 'bun:test';

import {
  SE_ACCOUNTS,
  SE_TAX_GROUPS,
  SE_TAXES,
  SeTemplateDefaultsError,
  seChartTemplateDefaults,
} from '@odoo/addon-l10n-se';

describe('SE chart-template defaults (template_se*.py)', () => {
  test('the root se template', () => {
    const defaults = seChartTemplateDefaults('se');
    expect(defaults.codeDigits).toBe('4');
    expect(defaults.name).toBeNull();
    expect(defaults.parent).toBeNull();
    expect(Object.keys(defaults.company)).toHaveLength(16);
    expect(defaults.company['account_fiscal_country_id']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.se',
    });
    expect(defaults.company['bank_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '193',
    });
    expect(defaults.company['cash_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '191',
    });
    expect(defaults.company['transfer_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '194',
    });
    expect(defaults.company['income_currency_exchange_account_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'a3960',
    });
    expect(defaults.company['account_sale_tax_id']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'sale_tax_25_goods',
    });
    expect(defaults.company['account_purchase_tax_id']).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'purchase_tax_25_goods',
    });
  });

  test('the K2 and K3 variants', () => {
    expect(seChartTemplateDefaults()).toEqual(seChartTemplateDefaults('se'));
    const k2 = seChartTemplateDefaults('se_K2');
    expect(k2).toMatchObject({
      codeDigits: '4',
      name: 'Swedish BAS Chart of Account complete K2',
      parent: 'se',
    });
    expect(Object.keys(k2.company)).toHaveLength(4);
    expect(k2.company['account_fiscal_country_id']).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.se',
    });
    const k3 = seChartTemplateDefaults('se_K3');
    expect(k3).toMatchObject({
      codeDigits: '4',
      name: 'Swedish BAS Chart of Account complete K3',
      parent: 'se_K2',
    });
    expect(k3.company).toEqual(k2.company);
  });

  test('every target of the shipped bundle resolves', () => {
    for (const variant of ['se', 'se_K2', 'se_K3'] as const) {
      expect(() => seChartTemplateDefaults(variant)).not.toThrow();
    }
    for (const tax of SE_TAXES) {
      if (tax.xmlid === 'sale_tax_25_goods' || tax.xmlid === 'purchase_tax_25_goods') {
        expect(tax.typeTaxUse).toBe(tax.xmlid === 'sale_tax_25_goods' ? 'sale' : 'purchase');
      }
    }
  });

  test('a missing account target fails closed', () => {
    const accounts = {
      ...SE_ACCOUNTS,
      se: SE_ACCOUNTS.se.filter((row) => row.xmlid !== 'a1910'),
    };
    try {
      seChartTemplateDefaults('se', { accounts });
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(SeTemplateDefaultsError);
      expect((error as SeTemplateDefaultsError).code).toBe('unknown_template_default_target');
      expect((error as Error).message).toContain('account_default_pos_receivable_account_id');
      expect((error as Error).message).toContain('a1910');
    }
  });

  test('a missing tax target fails closed', () => {
    const taxes = SE_TAXES.filter((tax) => tax.xmlid !== 'sale_tax_25_goods');
    expect(() => seChartTemplateDefaults('se', { taxes })).toThrow(SeTemplateDefaultsError);
  });

  test('a missing country target fails closed', () => {
    const taxGroups = SE_TAX_GROUPS.map((group) => ({ ...group, countryCode: 'DE' }));
    expect(() => seChartTemplateDefaults('se', { taxGroups })).toThrow(SeTemplateDefaultsError);
  });
});
