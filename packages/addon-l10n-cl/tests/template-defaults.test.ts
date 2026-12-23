import { describe, expect, test } from 'bun:test';

import {
  CL_ACCOUNTS,
  CL_TAXES,
  CL_TAX_GROUPS,
  clChartTemplateDefaults,
  type ClTemplateDefaultValue,
} from '@odoo/addon-l10n-cl';

const literal = (value: string | boolean | number): ClTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US?: string; es_419?: string }): ClTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): ClTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): ClTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): ClTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

describe('clChartTemplateDefaults (l10n_cl template_cl.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(clChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_cl_res_company, template_cl.py:16-42
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.cl'),
        bankAccountCodePrefix: literal('1101'),
        cashAccountCodePrefix: literal('1101'),
        transferAccountCodePrefix: literal('117'),
        accountDefaultPosReceivableAccountId: account('account_110421'),
        incomeCurrencyExchangeAccountId: account('account_320265'),
        expenseCurrencyExchangeAccountId: account('account_410195'),
        taxCalculationRoundingMethod: literal('round_globally'),
        accountSaleTaxId: tax('ITAX_19'),
        accountPurchaseTaxId: tax('OTAX_19'),
        deferredExpenseAccountId: account('account_110820'),
        expenseAccountId: account('account_410235'),
        incomeAccountId: account('account_310115'),
        receivableAccountId: account('account_110310'),
        payableAccountId: account('account_210210'),
        downpaymentAccountId: account('account_310140'),
        withholdingTaxBaseAccountId: account('account_210715'),
        accountStockValuationId: account('account_110612'),
        accountProductionWipAccountId: account('account_110660'),
        accountProductionWipOverheadAccountId: account('account_410255'),
      },
      accounts: {
        // _get_cl_account_account, template_cl.py:44-57
        account_110612: {
          accountStockExpenseId: account('account_410230'),
          accountStockVariationId: account('account_603100'),
        },
        account_110625: {
          assetDepreciationAccountId: account('account_121310'),
          assetExpenseAccountId: account('account_410141'),
        },
        account_110730: {
          assetDepreciationAccountId: account('account_121310'),
          assetExpenseAccountId: account('account_420120'),
        },
        account_121110: {
          assetDepreciationAccountId: account('account_121310'),
          assetExpenseAccountId: account('account_410141'),
        },
        account_121120: {
          assetDepreciationAccountId: account('account_121320'),
          assetExpenseAccountId: account('account_410141'),
        },
        account_121130: {
          assetDepreciationAccountId: account('account_121330'),
          assetExpenseAccountId: account('account_410141'),
        },
        account_150405: {
          assetDepreciationAccountId: account('account_121330'),
          assetExpenseAccountId: account('account_420120'),
        },
      },
      journals: {
        // _get_cl_account_journal, template_cl.py:59-68
        domestic_purchase: {
          name: text({ en_US: 'Domestic Purchases' }),
          code: literal('DMP'),
          type: literal('purchase'),
          sequence: literal(2),
          l10nLatamUseDocuments: literal(true),
          defaultAccountId: account('account_410235'),
        },
      },
    });
  });

  test('every xmlid target is a record of the CL data', () => {
    const defaults = clChartTemplateDefaults();
    const accountXmlids = new Set(CL_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CL_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      CL_TAX_GROUPS.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = CL_ACCOUNTS.filter((row) => row.xmlid !== 'account_210210');
    expect(() => clChartTemplateDefaults(withoutPayable)).toThrow(
      /unknown_template_default_target: company\.payableAccountId -> account\.account account_210210/,
    );
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = CL_TAXES.filter((row) => row.xmlid !== 'ITAX_19');
    expect(() => clChartTemplateDefaults(CL_ACCOUNTS, withoutSaleTax)).toThrow(
      /unknown_template_default_target: company\.accountSaleTaxId -> account\.tax ITAX_19/,
    );
  });
});
