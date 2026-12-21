import { describe, expect, test } from 'bun:test';

import {
  UY_ACCOUNTS,
  UY_TAXES,
  UyError,
  uyChartTemplateDefaults,
  type UyTemplateDefaultValue,
} from '@odoo/addon-l10n-uy';

const literal = (value: string | boolean): UyTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string }): UyTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): UyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): UyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): UyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): UyError => {
  try {
    run();
  } catch (error) {
    return error as UyError;
  }
  throw new Error('expected the mapping to throw');
};

describe('uyChartTemplateDefaults (l10n_uy template_uy.py)', () => {
  test('pins the company defaults with their xmlid targets', () => {
    const defaults = uyChartTemplateDefaults();
    expect(Object.keys(defaults.company)).toHaveLength(23);
    expect(defaults.company).toMatchObject({
      accountFiscalCountryId: country('base.uy'),
      bankAccountCodePrefix: literal('1111'),
      cashAccountCodePrefix: literal('1112'),
      transferAccountCodePrefix: literal('11120'),
      accountDefaultPosReceivableAccountId: account('uy_code_11307'),
      incomeCurrencyExchangeAccountId: account('uy_code_4302'),
      expenseCurrencyExchangeAccountId: account('uy_code_5302'),
      accountJournalEarlyPayDiscountLossAccountId: account('uy_code_5303'),
      accountJournalEarlyPayDiscountGainAccountId: account('uy_code_4303'),
      accountDiscountExpenseAllocationId: account('uy_code_5303'),
      accountDiscountIncomeAllocationId: account('uy_code_4303'),
      accountSaleTaxId: tax('vat1'),
      accountPurchaseTaxId: tax('vat4'),
      deferredExpenseAccountId: account('uy_code_11407'),
      deferredRevenueAccountId: account('uy_code_21321'),
      incomeAccountId: account('uy_code_4102'),
      expenseAccountId: account('uy_code_5401'),
      receivableAccountId: account('uy_code_11300'),
      payableAccountId: account('uy_code_21100'),
      downpaymentAccountId: account('uy_code_21301'),
      accountStockValuationId: account('uy_code_11701'),
      accountProductionWipAccountId: account('uy_code_11703'),
      accountProductionWipOverheadAccountId: account('uy_code_11731'),
    });
  });

  test('pins the journal defaults', () => {
    expect(uyChartTemplateDefaults().journals).toEqual({
      sale: {
        name: text({ en_US: 'Sales' }),
        code: literal('0001'),
        refundSequence: literal(false),
      },
      purchase: {
        name: text({ en_US: 'Purchases' }),
        code: literal('0002'),
        refundSequence: literal(false),
        defaultAccountId: account('uy_code_5401'),
      },
    });
  });

  test('pins the account-level defaults', () => {
    const accounts = uyChartTemplateDefaults().accounts;
    expect(Object.keys(accounts)).toHaveLength(9);
    expect(accounts['uy_code_11701']).toEqual({
      accountStockVariationId: account('uy_code_5401'),
    });
    expect(accounts['uy_code_12408']).toEqual({
      assetDepreciationAccountId: account('uy_code_12520'),
      assetExpenseAccountId: account('uy_code_5500'),
    });
  });

  test('every xmlid target is a record of the UY bundle', () => {
    const defaults = uyChartTemplateDefaults();
    const accountXmlids = new Set(UY_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(UY_TAXES.map((row) => row.xmlid));
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(value.xmlid).toBe('base.uy');
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPosReceivable = UY_ACCOUNTS.filter((row) => row.xmlid !== 'uy_code_11307');
    const error = thrown(() => uyChartTemplateDefaults(withoutPosReceivable));
    expect(error).toBeInstanceOf(UyError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account uy_code_11307');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutVat4 = UY_TAXES.filter((row) => row.xmlid !== 'vat4');
    const error = thrown(() => uyChartTemplateDefaults(UY_ACCOUNTS, withoutVat4));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax vat4');
  });
});
