import { describe, expect, test } from 'bun:test';

import {
  NZ_ACCOUNTS,
  NZ_TAXES,
  NZ_TAX_GROUPS,
  NzTemplateError,
  nzChartTemplateDefaults,
  type NzTemplateDefaultValue,
} from '@odoo/addon-l10n-nz';

// Expected values transcribed from odoo-old @67611077d3ee,
// addons/l10n_nz/models/template_nz.py.
const literal = (value: string | boolean | number): NzTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): NzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): NzTemplateError => {
  try {
    run();
  } catch (error) {
    return error as NzTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('nzChartTemplateDefaults (l10n_nz template_nz.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(nzChartTemplateDefaults()).toEqual({
      // _get_nz_template_data, template_nz.py:9-13
      codeDigits: '5',
      // _get_nz_res_company, template_nz.py:15-40
      company: {
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.nz'),
        bankAccountCodePrefix: literal('1111'),
        cashAccountCodePrefix: literal('1113'),
        transferAccountCodePrefix: literal('11170'),
        accountDefaultPosReceivableAccountId: account('nz_11220'),
        incomeCurrencyExchangeAccountId: account('nz_61630'),
        expenseCurrencyExchangeAccountId: account('nz_61630'),
        accountJournalEarlyPayDiscountLossAccountId: account('nz_61610'),
        accountJournalEarlyPayDiscountGainAccountId: account('nz_61620'),
        accountSaleTaxId: tax('nz_tax_sale_15'),
        accountPurchaseTaxId: tax('nz_tax_purchase_15'),
        fiscalyearLastMonth: literal('3'),
        fiscalyearLastDay: literal(31),
        expenseAccountId: account('nz_51110'),
        incomeAccountId: account('nz_41110'),
        receivableAccountId: account('nz_11200'),
        payableAccountId: account('nz_21200'),
        accountStockValuationId: account('nz_11330'),
      },
      // template_nz.py:38: stock_account_production_cost_id lives on the
      // mrp_account company sidecar.
      companyMrp: {
        stockAccountProductionCostId: account('nz_11350'),
      },
    });
  });

  test('every xmlid target is a record of the NZ bundle', () => {
    const defaults = nzChartTemplateDefaults();
    const accountXmlids = new Set(NZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(NZ_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      NZ_TAX_GROUPS.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`),
    );
    const values = [...Object.values(defaults.company), ...Object.values(defaults.companyMrp)];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const without = NZ_ACCOUNTS.filter((row) => row.xmlid !== 'nz_11350');
    const error = thrown(() => nzChartTemplateDefaults(without));
    expect(error).toBeInstanceOf(NzTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('companyMrp.stockAccountProductionCostId');
    expect(error.message).toContain('account.account nz_11350');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const without = NZ_TAXES.filter((row) => row.xmlid !== 'nz_tax_purchase_15');
    const error = thrown(() => nzChartTemplateDefaults(NZ_ACCOUNTS, without));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax nz_tax_purchase_15');
  });

  test('the country target needs the tax groups that declare base.nz', () => {
    const error = thrown(() => nzChartTemplateDefaults(NZ_ACCOUNTS, NZ_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.nz');
  });
});
