import { describe, expect, test } from 'bun:test';

import {
  IE_ACCOUNTS,
  IeDataError,
  ieChartTemplateDefaults,
  type IeTemplateDefaultValue,
} from '@odoo/addon-l10n-ie';

const ref = (model: string, xmlid: string): IeTemplateDefaultValue => ({
  kind: 'ref',
  model: model as 'account.account',
  xmlid,
});

describe('IE chart template defaults (template_ie.py)', () => {
  const defaults = ieChartTemplateDefaults();

  test('code_digits is 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('res.company carries all 18 fields', () => {
    expect(Object.keys(defaults.company).sort()).toEqual([
      'accountDefaultPosReceivableAccountId',
      'accountFiscalCountryId',
      'accountJournalEarlyPayDiscountGainAccountId',
      'accountJournalEarlyPayDiscountLossAccountId',
      'accountPurchaseTaxId',
      'accountSaleTaxId',
      'accountStockValuationId',
      'bankAccountCodePrefix',
      'cashAccountCodePrefix',
      'defaultCashDifferenceExpenseAccountId',
      'defaultCashDifferenceIncomeAccountId',
      'expenseAccountId',
      'expenseCurrencyExchangeAccountId',
      'incomeAccountId',
      'incomeCurrencyExchangeAccountId',
      'payableAccountId',
      'receivableAccountId',
      'transferAccountCodePrefix',
    ]);
  });

  test('company values: IE fiscal country, 230/231/232 prefixes and the tax pair', () => {
    expect(defaults.company.accountFiscalCountryId).toEqual(ref('res.country', 'base.ie'));
    expect(defaults.company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '230' });
    expect(defaults.company.cashAccountCodePrefix).toEqual({ kind: 'literal', value: '231' });
    expect(defaults.company.transferAccountCodePrefix).toEqual({ kind: 'literal', value: '232' });
    expect(defaults.company.accountSaleTaxId).toEqual(ref('account.tax', 'ie_tax_sale_goods_23'));
    expect(defaults.company.accountPurchaseTaxId).toEqual(
      ref('account.tax', 'ie_tax_purchase_goods_23'),
    );
    expect(defaults.company.receivableAccountId).toEqual(
      ref('account.account', 'l10n_ie_account_2100'),
    );
    expect(defaults.company.payableAccountId).toEqual(ref('account.account', 'l10n_ie_account_34'));
  });

  test('every account default points at a 3- or 4-digit IE account of the bundle', () => {
    const known = new Set(IE_ACCOUNTS.map((account) => account.xmlid));
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref' || value.model !== 'account.account') continue;
      expect(known.has(value.xmlid)).toBe(true);
    }
  });

  test('account.account: the stock valuation account maps its variation account', () => {
    expect(defaults.accounts).toEqual({
      l10n_ie_account_2000: {
        accountStockVariationId: ref('account.account', 'l10n_ie_account_60'),
      },
    });
  });

  test('fails closed when an account target is missing from the bundle', () => {
    const without = IE_ACCOUNTS.filter((account) => account.xmlid !== 'l10n_ie_account_2101');
    expect(() => ieChartTemplateDefaults(without)).toThrow(IeDataError);
    try {
      ieChartTemplateDefaults(without);
    } catch (error) {
      expect((error as IeDataError).code).toBe('unknown_template_default_target');
      expect((error as IeDataError).message).toContain(
        'company.accountDefaultPosReceivableAccountId -> account.account l10n_ie_account_2101',
      );
    }
  });
});
