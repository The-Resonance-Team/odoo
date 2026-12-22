import { describe, expect, test } from 'bun:test';

import {
  UA_ACCOUNTS,
  UA_TAX_GROUPS,
  UA_TAXES,
  UaChartError,
  uaChartTemplateDefaults,
  type UaTemplateDefaultValue,
} from '@odoo/addon-l10n-ua';

const literal = (value: string | boolean): UaTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): UaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): UaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): UaTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): UaChartError => {
  try {
    run();
  } catch (error) {
    return error as UaChartError;
  }
  throw new Error('expected the mapping to throw');
};

describe('uaChartTemplateDefaults (l10n_ua template_ua_psbo.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(uaChartTemplateDefaults()).toEqual({
      templateName: { en_US: 'IFRS Chart of Accounts', uk_UA: 'План рахунків ПСБО' },
      codeDigits: '6',
      company: {
        // _get_ua_psbo_res_company, template_ua_psbo.py:16-37
        angloSaxonAccounting: literal(true),
        displayInvoiceAmountTotalWords: literal(true),
        accountFiscalCountryId: country('base.ua'),
        bankAccountCodePrefix: literal('311'),
        cashAccountCodePrefix: literal('301'),
        transferAccountCodePrefix: literal('333'),
        accountDefaultPosReceivableAccountId: account('ua_psbp_366'),
        incomeCurrencyExchangeAccountId: account('ua_psbp_711'),
        expenseCurrencyExchangeAccountId: account('ua_psbp_942'),
        accountSaleTaxId: tax('sale_tax_template_vat20_psbo'),
        accountPurchaseTaxId: tax('purchase_tax_template_vat20_psbo'),
        expenseAccountId: account('ua_psbp_901'),
        incomeAccountId: account('ua_psbp_701'),
        receivableAccountId: account('ua_psbp_361'),
        payableAccountId: account('ua_psbp_631'),
        accountStockValuationId: account('ua_psbp_201'),
      },
      accounts: {
        // _get_ua_psbo_account_account, template_ua_psbo.py:39-46
        ua_psbp_201: {
          accountStockExpenseId: account('ua_psbp_808'),
          accountStockVariationId: account('ua_psbp_801'),
        },
      },
    });
  });

  test('every xmlid target is a record of the UA bundle', () => {
    const defaults = uaChartTemplateDefaults();
    const accountXmlids = new Set(UA_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(UA_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      UA_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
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
    const without366 = UA_ACCOUNTS.filter((row) => row.xmlid !== 'ua_psbp_366');
    const error = thrown(() => uaChartTemplateDefaults(without366));
    expect(error).toBeInstanceOf(UaChartError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account ua_psbp_366');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = UA_TAXES.filter((row) => row.xmlid !== 'sale_tax_template_vat20_psbo');
    const error = thrown(() => uaChartTemplateDefaults(UA_ACCOUNTS, withoutSaleTax));
    expect(error).toBeInstanceOf(UaChartError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax sale_tax_template_vat20_psbo');
  });

  test('a missing country evidence fails closed', () => {
    const error = thrown(() => uaChartTemplateDefaults(UA_ACCOUNTS, UA_TAXES, []));
    expect(error).toBeInstanceOf(UaChartError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.ua');
  });
});
