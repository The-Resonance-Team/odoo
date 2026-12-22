import { describe, expect, test } from 'bun:test';

import { siChartTemplateDefaults } from '../index';

describe('siChartTemplateDefaults', () => {
  // l10n_si/models/template_si.py:9-33.
  test('code_digits is 6', () => {
    expect(siChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('carries the 13 res.company defaults', () => {
    expect(Object.keys(siChartTemplateDefaults().company).sort()).toEqual([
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
    ]);
  });

  test('maps refs to their template xmlids', () => {
    const company = siChartTemplateDefaults().company;
    expect(company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.si',
    });
    expect(company.receivableAccountId).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'gd_acc_120000',
    });
    expect(company.accountSaleTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'gd_taxr_3',
    });
  });

  test('maps code prefixes to literals', () => {
    const company = siChartTemplateDefaults().company;
    expect(company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '110' });
    expect(company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '100' });
    expect(company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '109' });
  });

  test('fails closed when a target is missing from the bundle', () => {
    expect(() => siChartTemplateDefaults([])).toThrow('unknown_template_default_target');
  });
});
