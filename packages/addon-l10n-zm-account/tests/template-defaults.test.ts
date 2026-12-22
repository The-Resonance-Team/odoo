import { describe, expect, test } from 'bun:test';

import {
  ZM_ACCOUNTS,
  ZM_TAXES,
  ZmTemplateError,
  zmChartTemplateDefaults,
  type ZmTemplateDefaultValue,
} from '@odoo/addon-l10n-zm-account';

const literal = (value: string | boolean): ZmTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): ZmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): ZmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): ZmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): ZmTemplateError => {
  try {
    run();
  } catch (error) {
    return error as ZmTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('zmChartTemplateDefaults (l10n_zm_account template_zm.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(zmChartTemplateDefaults()).toEqual({
      codeDigits: '7',
      company: {
        // _get_zm_res_company, template_zm.py:16-39
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.zm'),
        bankAccountCodePrefix: literal('840000'),
        cashAccountCodePrefix: literal('840000'),
        transferAccountCodePrefix: literal('840000'),
        incomeCurrencyExchangeAccountId: account('zm_account_4210000'),
        expenseCurrencyExchangeAccountId: account('zm_account_4210000'),
        accountDefaultPosReceivableAccountId: account('zm_account_8100000'),
        accountJournalEarlyPayDiscountLossAccountId: account('zm_account_3550000'),
        accountJournalEarlyPayDiscountGainAccountId: account('zm_account_2700000'),
        deferredExpenseAccountId: account('zm_account_8900000'),
        deferredRevenueAccountId: account('zm_account_9900000'),
        accountSaleTaxId: tax('zm_tax_sale_16'),
        accountPurchaseTaxId: tax('zm_tax_purchase_16'),
        incomeAccountId: account('zm_account_1000000'),
        expenseAccountId: account('zm_account_3800000'),
        receivableAccountId: account('zm_account_8000000'),
        payableAccountId: account('zm_account_9000000'),
      },
    });
  });

  test('every xmlid target is a record of the ZM bundle', () => {
    const defaults = zmChartTemplateDefaults();
    const accountXmlids = new Set(ZM_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(ZM_TAXES.map((row) => row.xmlid));
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(value.xmlid).toBe('base.zm');
    }
  });

  test('the bank, cash and transfer prefixes are the same 840000', () => {
    const company = zmChartTemplateDefaults().company;
    expect(company['bankAccountCodePrefix']).toEqual(literal('840000'));
    expect(company['cashAccountCodePrefix']).toEqual(literal('840000'));
    expect(company['transferAccountCodePrefix']).toEqual(literal('840000'));
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = ZM_ACCOUNTS.filter((row) => row.xmlid !== 'zm_account_9000000');
    const error = thrown(() => zmChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(ZmTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account zm_account_9000000');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = ZM_TAXES.filter((row) => row.xmlid !== 'zm_tax_sale_16');
    const error = thrown(() => zmChartTemplateDefaults(ZM_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax zm_tax_sale_16');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => zmChartTemplateDefaults(ZM_ACCOUNTS, ZM_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.zm');
  });
});
