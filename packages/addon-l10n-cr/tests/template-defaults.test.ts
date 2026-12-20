import { describe, expect, test } from 'bun:test';

import {
  CR_ACCOUNTS,
  CR_TAXES,
  CR_TAX_GROUPS,
  CrDataError,
  crChartTemplateDefaults,
  type CrTemplateDefaultValue,
} from '@odoo/addon-l10n-cr';

const literal = (value: string | boolean): CrTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): CrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): CrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): CrDataError => {
  try {
    run();
  } catch (error) {
    return error as CrDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('crChartTemplateDefaults (l10n_cr template_cr.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(crChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_cr_res_company, template_cr.py:16-31
        account_fiscal_country_id: country('base.cr'),
        bank_account_code_prefix: literal('0.1112'),
        cash_account_code_prefix: literal('0.1111'),
        transfer_account_code_prefix: literal('0.1114'),
        account_default_pos_receivable_account_id: account('account_account_template_0_112011'),
        income_currency_exchange_account_id: account('account_account_template_0_450001'),
        expense_currency_exchange_account_id: account('account_account_template_0_530004'),
        account_sale_tax_id: tax('account_tax_template_IV_0'),
        account_purchase_tax_id: tax('account_tax_template_IV_1'),
        income_account_id: account('account_account_template_0_410001'),
        expense_account_id: account('account_account_template_0_511301'),
        receivable_account_id: account('account_account_template_0_112001'),
        payable_account_id: account('account_account_template_0_211001'),
        account_stock_valuation_id: account('account_account_template_0_113101'),
      },
      accounts: {
        // _get_cr_account_account, template_cr.py:36-41
        account_account_template_0_113101: {
          account_stock_expense_id: account('account_account_template_0_511302'),
          account_stock_variation_id: account('account_account_template_0_520001'),
        },
      },
    });
  });

  test('every xmlid target is a record of the CR bundle', () => {
    const defaults = crChartTemplateDefaults();
    const accountXmlids = new Set(CR_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CR_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      CR_TAX_GROUPS.map((row) => 'base.' + row.countryCode.toLowerCase()),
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

  test('the stock valuation account is the account with the stock overrides', () => {
    const defaults = crChartTemplateDefaults();
    const valuation = defaults.company['account_stock_valuation_id'];
    expect(valuation?.kind).toBe('ref');
    if (valuation?.kind !== 'ref') throw new Error('expected a ref');
    expect(Object.keys(defaults.accounts)).toEqual([valuation.xmlid]);
  });

  test('the default taxes have the type the company constraint expects', () => {
    const defaults = crChartTemplateDefaults();
    const sale = defaults.company['account_sale_tax_id'];
    const purchase = defaults.company['account_purchase_tax_id'];
    expect(sale).toEqual(tax('account_tax_template_IV_0'));
    expect(purchase).toEqual(tax('account_tax_template_IV_1'));
    expect(CR_TAXES.find((row) => row.xmlid === 'account_tax_template_IV_0')?.typeTaxUse).toBe(
      'sale',
    );
    expect(CR_TAXES.find((row) => row.xmlid === 'account_tax_template_IV_1')?.typeTaxUse).toBe(
      'purchase',
    );
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = CR_ACCOUNTS.filter(
      (row) => row.xmlid !== 'account_account_template_0_211001',
    );
    const error = thrown(() => crChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(CrDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payable_account_id');
    expect(error.message).toContain('account.account account_account_template_0_211001');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = CR_TAXES.filter((row) => row.xmlid !== 'account_tax_template_IV_0');
    const error = thrown(() => crChartTemplateDefaults(CR_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax account_tax_template_IV_0');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => crChartTemplateDefaults(CR_ACCOUNTS, CR_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.cr');
  });

  test('a default tax of the wrong type fails closed', () => {
    const wrongSaleType = CR_TAXES.map((row) =>
      row.xmlid === 'account_tax_template_IV_0' ? { ...row, typeTaxUse: 'purchase' } : row,
    );
    const error = thrown(() => crChartTemplateDefaults(CR_ACCOUNTS, wrongSaleType));
    expect(error.code).toBe('default_tax_type_mismatch');
    expect(error.message).toContain('account_sale_tax_id');
    expect(error.message).toContain('account_tax_template_IV_0');
    expect(error.message).toContain('expected sale');
  });
});
