import { describe, expect, test } from 'bun:test';

import {
  clChartTemplateDefaults,
  CL_ACCOUNTS,
  CL_TAXES,
  CL_TAX_GROUPS,
  ClDataError,
  type ClTemplateDefaultValue,
} from '@odoo/addon-l10n-cl';

const literal = (value: string | number | boolean): ClTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: Record<string, string>): ClTemplateDefaultValue => ({ kind: 'text', value });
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

const thrown = (run: () => unknown): ClDataError => {
  try {
    run();
  } catch (error) {
    return error as ClDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('clChartTemplateDefaults (l10n_cl template_cl.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(clChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_cl_res_company, template_cl.py:15-41
        anglo_saxon_accounting: literal(true),
        account_fiscal_country_id: country('base.cl'),
        bank_account_code_prefix: literal('1101'),
        cash_account_code_prefix: literal('1101'),
        transfer_account_code_prefix: literal('117'),
        account_default_pos_receivable_account_id: account('account_110421'),
        income_currency_exchange_account_id: account('account_320265'),
        expense_currency_exchange_account_id: account('account_410195'),
        tax_calculation_rounding_method: literal('round_globally'),
        account_sale_tax_id: tax('ITAX_19'),
        account_purchase_tax_id: tax('OTAX_19'),
        deferred_expense_account_id: account('account_110820'),
        expense_account_id: account('account_410235'),
        income_account_id: account('account_310115'),
        receivable_account_id: account('account_110310'),
        payable_account_id: account('account_210210'),
        downpayment_account_id: account('account_310140'),
        withholding_tax_base_account_id: account('account_210715'),
        account_stock_valuation_id: account('account_110612'),
        account_production_wip_account_id: account('account_110660'),
        account_production_wip_overhead_account_id: account('account_410255'),
      },
      accounts: {
        // _get_cl_account_account, template_cl.py:43-56
        account_110612: {
          account_stock_expense_id: account('account_410230'),
          account_stock_variation_id: account('account_603100'),
        },
        account_110625: {
          asset_depreciation_account_id: account('account_121310'),
          asset_expense_account_id: account('account_410141'),
        },
        account_110730: {
          asset_depreciation_account_id: account('account_121310'),
          asset_expense_account_id: account('account_420120'),
        },
        account_121110: {
          asset_depreciation_account_id: account('account_121310'),
          asset_expense_account_id: account('account_410141'),
        },
        account_121120: {
          asset_depreciation_account_id: account('account_121320'),
          asset_expense_account_id: account('account_410141'),
        },
        account_121130: {
          asset_depreciation_account_id: account('account_121330'),
          asset_expense_account_id: account('account_410141'),
        },
        account_150405: {
          asset_depreciation_account_id: account('account_121330'),
          asset_expense_account_id: account('account_420120'),
        },
      },
      journals: {
        // _get_cl_account_journal, template_cl.py:58-70
        domestic_purchase: {
          name: text({ en_US: 'Domestic Purchases' }),
          code: literal('DMP'),
          type: literal('purchase'),
          sequence: literal(2),
          l10n_latam_use_documents: literal(true),
          default_account_id: account('account_410235'),
        },
      },
    });
  });

  test('every xmlid target is a record of the CL bundle', () => {
    const defaults = clChartTemplateDefaults();
    const accountXmlids = new Set(CL_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CL_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      CL_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const error = thrown(() => clChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(ClDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payable_account_id');
    expect(error.message).toContain('account.account account_210210');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = CL_TAXES.filter((row) => row.xmlid !== 'ITAX_19');
    const error = thrown(() => clChartTemplateDefaults(CL_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax ITAX_19');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    // account_410235 is both the company expense account and the journal's
    // default account; Odoo's company mapping is validated first.
    const withoutDefaultAccount = CL_ACCOUNTS.filter((row) => row.xmlid !== 'account_410235');
    const error = thrown(() => clChartTemplateDefaults(withoutDefaultAccount));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.expense_account_id');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => clChartTemplateDefaults(CL_ACCOUNTS, CL_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.cl');
  });
});
