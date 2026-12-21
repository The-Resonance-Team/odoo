import { describe, expect, test } from 'bun:test';

import { PA_ACCOUNTS, PA_TAXES, paChartTemplateDefaults } from '@odoo/addon-l10n-pa';

// Source: odoo-old/addons/l10n_pa/models/template_pa.py:9-50.

describe('paChartTemplateDefaults', () => {
  test('code_digits is 9 (template_pa.py:9-13)', () => {
    expect(paChartTemplateDefaults().codeDigits).toBe('9');
  });

  test('company defaults keep every template_pa.py:15-33 value', () => {
    const { company } = paChartTemplateDefaults();
    expect(Object.keys(company).sort()).toEqual(
      [
        'accountDefaultPosReceivableAccountId',
        'accountFiscalCountryId',
        'accountPurchaseTaxId',
        'accountSaleTaxId',
        'bankAccountCodePrefix',
        'cashAccountCodePrefix',
        'expenseAccountId',
        'expenseCurrencyExchangeAccountId',
        'incomeAccountId',
        'incomeCurrencyExchangeAccountId',
        'payableAccountId',
        'receivableAccountId',
        'transferAccountCodePrefix',
      ].sort(),
    );
    expect(company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.pa',
    });
    expect(company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '1.1.01.1' });
    expect(company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '1.1.01.2' });
    expect(company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '1.1.01.9' });
    expect(company.accountDefaultPosReceivableAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '1_1_02_02',
    });
    expect(company.accountSaleTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'itbms_7_sale',
    });
    expect(company.accountPurchaseTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'itbms_7_purchase',
    });
    expect(company.incomeCurrencyExchangeAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '4_2_04_01',
    });
    expect(company.expenseCurrencyExchangeAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '5_4_01_02',
    });
    expect(company.expenseAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '5_1_01_02',
    });
    expect(company.incomeAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '4_1_01_01',
    });
    expect(company.receivableAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '1_1_02_01',
    });
    expect(company.payableAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: '2_1_01_01',
    });
  });

  test('the eight asset accounts share the depreciation and expense mapping', () => {
    // template_pa.py:35-50.
    const { accounts } = paChartTemplateDefaults();
    expect(Object.keys(accounts).sort()).toEqual([
      '1_2_02_01',
      '1_2_02_02',
      '1_2_02_03',
      '1_2_02_04',
      '1_2_02_05',
      '1_2_02_07',
      '1_2_02_08',
      '1_2_02_09',
    ]);
    for (const fields of Object.values(accounts)) {
      expect(fields.assetDepreciationAccountId).toEqual({
        kind: 'ref',
        model: 'account.account',
        xmlid: '1_2_02_99',
      });
      expect(fields.assetExpenseAccountId).toEqual({
        kind: 'ref',
        model: 'account.account',
        xmlid: '5_3_01_01',
      });
    }
  });

  test('a missing account target fails closed', () => {
    const withoutPosReceivable = PA_ACCOUNTS.filter((account) => account.xmlid !== '1_1_02_02');
    expect(() => paChartTemplateDefaults(withoutPosReceivable)).toThrow(
      'unknown_template_default_target: company.accountDefaultPosReceivableAccountId -> account.account 1_1_02_02',
    );
  });

  test('a missing tax target fails closed', () => {
    const withoutSaleTax = PA_TAXES.filter((tax) => tax.xmlid !== 'itbms_7_sale');
    expect(() => paChartTemplateDefaults(PA_ACCOUNTS, withoutSaleTax)).toThrow(
      'unknown_template_default_target: company.accountSaleTaxId -> account.tax itbms_7_sale',
    );
  });
});
