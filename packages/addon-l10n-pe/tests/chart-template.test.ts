import { describe, expect, test } from 'bun:test';

import {
  PE_ACCOUNTS,
  PE_TAXES,
  PE_TAX_GROUPS,
  PeChartTemplateError,
  peChartTemplateDefaults,
  type PeTemplateDefaultValue,
} from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/template_pe.py:6-60
// (Odoo 20 @ 67611077d3ee).

const literal = (value: string | boolean): PeTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): PeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): PeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): PeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): PeChartTemplateError => {
  try {
    run();
  } catch (error) {
    return error as PeChartTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('peChartTemplateDefaults (l10n_pe template_pe.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(peChartTemplateDefaults()).toEqual({
      codeDigits: '7',
      company: {
        // _get_pe_res_company, template_pe.py:15-43
        accountFiscalCountryId: country('base.pe'),
        bankAccountCodePrefix: literal('1041'),
        cashAccountCodePrefix: literal('1031'),
        transferAccountCodePrefix: literal('1051'),
        accountDefaultPosReceivableAccountId: account('chart1215'),
        incomeCurrencyExchangeAccountId: account('chart776'),
        expenseCurrencyExchangeAccountId: account('chart676'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart675'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart775'),
        accountDiscountExpenseAllocationId: account('chart7411'),
        accountDiscountIncomeAllocationId: account('chart7311'),
        accountSaleTaxId: tax('sale_tax_igv_18'),
        accountPurchaseTaxId: tax('purchase_tax_igv_18'),
        deferredExpenseAccountId: account('chart189'),
        deferredRevenueAccountId: account('chart496'),
        expenseAccountId: account('chart6011'),
        incomeAccountId: account('chart70121'),
        receivableAccountId: account('chart1213'),
        payableAccountId: account('chart4212'),
        downpaymentAccountId: account('chart496'),
        accountStockValuationId: account('chart20111'),
        accountProductionWipAccountId: account('chart23111'),
        accountProductionWipOverheadAccountId: account('chart23113'),
      },
      accounts: {
        // _get_pe_account_account, template_pe.py:53-60
        chart20111: {
          accountStockExpenseId: account('chart6111'),
          accountStockVariationId: account('chart69121'),
        },
      },
      journals: {
        // _get_pe_account_journal, template_pe.py:45-51
        purchase: { defaultAccountId: account('chart6011') },
      },
    });
  });

  test('every xmlid target is a record of the PE bundle', () => {
    const defaults = peChartTemplateDefaults();
    const accountXmlids = new Set(PE_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(PE_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(PE_TAX_GROUPS.map((row) => row.countryXmlid));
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
    const withoutChart4212 = PE_ACCOUNTS.filter((row) => row.xmlid !== 'chart4212');
    const error = thrown(() => peChartTemplateDefaults(withoutChart4212));
    expect(error).toBeInstanceOf(PeChartTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account chart4212');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleIgv = PE_TAXES.filter((row) => row.xmlid !== 'sale_tax_igv_18');
    const error = thrown(() => peChartTemplateDefaults(PE_ACCOUNTS, withoutSaleIgv));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax sale_tax_igv_18');
  });

  test('a shared company/journal account target missing fails closed', () => {
    // chart6011 is both the purchase journal's default account and the
    // company expense account; the company mapping is visited first.
    const withoutChart6011 = PE_ACCOUNTS.filter((row) => row.xmlid !== 'chart6011');
    const error = thrown(() => peChartTemplateDefaults(withoutChart6011));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.expenseAccountId');
    expect(error.message).toContain('account.account chart6011');
  });

  test('an account-template target missing from the bundle fails closed', () => {
    const withoutChart6111 = PE_ACCOUNTS.filter((row) => row.xmlid !== 'chart6111');
    const error = thrown(() => peChartTemplateDefaults(withoutChart6111));
    expect(error.message).toContain('account.chart20111.accountStockExpenseId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => peChartTemplateDefaults(PE_ACCOUNTS, PE_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.pe');
  });
});
