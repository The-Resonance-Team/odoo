import { describe, expect, test } from 'bun:test';

import {
  IT_ACCOUNTS,
  IT_FISCAL_POSITIONS,
  IT_TAXES,
  IT_TAX_GROUPS,
  ItReferenceError,
  itChartTemplateDefaults,
  type ItTemplateDefaultValue,
} from '@odoo/addon-l10n-it';

const literal = (value: string | boolean): ItTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): ItTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): ItTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): ItTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): ItReferenceError => {
  try {
    run();
  } catch (error) {
    return error as ItReferenceError;
  }
  throw new Error('expected the mapping to throw');
};

describe('itChartTemplateDefaults (l10n_it template_it.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(itChartTemplateDefaults()).toEqual({
      // _get_it_template_data, template_it.py:9-11
      templateData: {},
      company: {
        // _get_it_res_company, template_it.py:13-36
        accountFiscalCountryId: country('base.it'),
        bankAccountCodePrefix: literal('182'),
        cashAccountCodePrefix: literal('180'),
        transferAccountCodePrefix: literal('183'),
        accountDefaultPosReceivableAccountId: account('1508'),
        incomeCurrencyExchangeAccountId: account('3220'),
        expenseCurrencyExchangeAccountId: account('4920'),
        accountJournalEarlyPayDiscountLossAccountId: account('4111'),
        accountJournalEarlyPayDiscountGainAccountId: account('3111'),
        accountSaleTaxId: tax('22v'),
        accountPurchaseTaxId: tax('22am'),
        expenseAccountId: account('4101'),
        incomeAccountId: account('3101'),
        receivableAccountId: account('1501'),
        payableAccountId: account('2501'),
        accountStockValuationId: account('1404'),
      },
      accounts: {
        // _get_it_account_account, template_it.py:38-45
        '1404': {
          accountStockExpenseId: account('4101'),
          accountStockVariationId: account('4131'),
        },
      },
      skipped: [
        // template_it.py:28-29; no CompanyAccount column in the pinned schema.
        { field: 'deferredExpenseAccountId', xmlid: '1902', reason: 'no_column' },
        { field: 'deferredRevenueAccountId', xmlid: '2702', reason: 'no_column' },
      ],
    });
  });

  test('every xmlid target is a record of the Italian bundle', () => {
    const defaults = itChartTemplateDefaults();
    const accountXmlids = new Set(IT_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(IT_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set([
      ...IT_TAX_GROUPS.map((row) => row.countryXmlid),
      ...IT_FISCAL_POSITIONS.map((row) => row.countryXmlid),
    ]);
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const without1508 = IT_ACCOUNTS.filter((row) => row.xmlid !== '1508');
    const error = thrown(() => itChartTemplateDefaults(without1508));
    expect(error).toBeInstanceOf(ItReferenceError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account 1508');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const without22v = IT_TAXES.filter((row) => row.xmlid !== '22v');
    const error = thrown(() => itChartTemplateDefaults(IT_ACCOUNTS, without22v));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax 22v');
  });

  test('an account override target missing from the bundle fails closed', () => {
    const without4131 = IT_ACCOUNTS.filter((row) => row.xmlid !== '4131');
    const error = thrown(() => itChartTemplateDefaults(without4131));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.1404.accountStockVariationId');
  });

  test('the fiscal country needs country evidence in the bundle', () => {
    const error = thrown(() => itChartTemplateDefaults(IT_ACCOUNTS, IT_TAXES, [], []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.it');
  });
});
