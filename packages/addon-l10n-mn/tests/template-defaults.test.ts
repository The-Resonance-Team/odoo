import { describe, expect, test } from 'bun:test';

import {
  MN_ACCOUNTS,
  MnBundleError,
  mnChartTemplateDefaults,
  type MnTemplateDefaultValue,
} from '@odoo/addon-l10n-mn';

const literal = (value: string | boolean): MnTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): MnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): MnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

describe('MN chart template defaults (template_mn.py:9-37)', () => {
  test('code_digits and every company default match the Odoo source', () => {
    const defaults = mnChartTemplateDefaults();
    expect(defaults.codeDigits).toBe('8');
    expect(defaults.company).toEqual({
      angloSaxonAccounting: literal(true),
      accountFiscalCountryId: country('base.mn'),
      bankAccountCodePrefix: literal('11'),
      cashAccountCodePrefix: literal('10'),
      transferAccountCodePrefix: literal('1109'),
      accountDefaultPosReceivableAccountId: account('account_template_1201_0202'),
      incomeCurrencyExchangeAccountId: account('account_template_5301_0201'),
      expenseCurrencyExchangeAccountId: account('account_template_5302_0201'),
      accountJournalEarlyPayDiscountLossAccountId: account('account_template_5701_0201'),
      accountJournalEarlyPayDiscountGainAccountId: account('account_template_5701_0101'),
      accountSaleTaxId: tax('account_tax_sale_vat1'),
      accountPurchaseTaxId: tax('account_tax_purchase_vat1'),
      expenseAccountId: account('account_template_6101_0101'),
      incomeAccountId: account('account_template_5101_0101'),
      receivableAccountId: account('account_template_1201_0201'),
      payableAccountId: account('account_template_3101_0201'),
      accountStockValuationId: account('account_template_1401_0101'),
    });
    expect(Object.keys(defaults.company)).toHaveLength(17);
  });

  test('with the shipped bundle every referenced target resolves', () => {
    const defaults = mnChartTemplateDefaults();
    for (const value of Object.values(defaults.company)) {
      expect(value).toBeDefined();
    }
    expect(MN_ACCOUNTS.length).toBeGreaterThan(0);
  });

  test('a bundle missing a target fails closed with a typed error', () => {
    let caught: unknown;
    try {
      mnChartTemplateDefaults([]);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MnBundleError);
    expect((caught as MnBundleError).code).toBe('unknown_template_default_target');
  });
});
