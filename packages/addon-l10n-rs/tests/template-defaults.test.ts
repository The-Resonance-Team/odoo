import { describe, expect, test } from 'bun:test';

import {
  RS_ACCOUNTS,
  RS_TAX_GROUPS,
  RS_TAXES,
  RsBundleError,
  rsChartTemplateDefaults,
  type RsTemplateDefaultValue,
} from '@odoo/addon-l10n-rs';

const literal = (value: string | boolean): RsTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): RsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): RsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): RsTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): RsBundleError => {
  try {
    run();
  } catch (error) {
    return error as RsBundleError;
  }
  throw new Error('expected the mapping to throw');
};

describe('rsChartTemplateDefaults (l10n_rs template_rs.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(rsChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_rs_res_company, template_rs.py:19-33
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.rs'),
        bankAccountCodePrefix: literal('241'),
        cashAccountCodePrefix: literal('243'),
        transferAccountCodePrefix: literal('250'),
        incomeCurrencyExchangeAccountId: account('rs_663'),
        expenseCurrencyExchangeAccountId: account('rs_563'),
        defaultCashDifferenceIncomeAccountId: account('rs_6791'),
        defaultCashDifferenceExpenseAccountId: account('rs_5791'),
        accountSaleTaxId: tax('rs_sale_vat_20'),
        accountPurchaseTaxId: tax('rs_purchase_vat_20'),
        expenseAccountId: account('rs_501'),
        incomeAccountId: account('rs_604'),
        receivableAccountId: account('rs_204'),
        payableAccountId: account('rs_435'),
      },
    });
  });

  test('every xmlid target is a record of the RS bundle', () => {
    const defaults = rsChartTemplateDefaults();
    const accountXmlids = new Set(RS_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(RS_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      RS_TAX_GROUPS.map((row) => `base.${row.countryCode?.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutRs501 = RS_ACCOUNTS.filter((row) => row.xmlid !== 'rs_501');
    const error = thrown(() => rsChartTemplateDefaults(withoutRs501));
    expect(error).toBeInstanceOf(RsBundleError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.expenseAccountId');
    expect(error.message).toContain('account.account rs_501');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleVat20 = RS_TAXES.filter((row) => row.xmlid !== 'rs_sale_vat_20');
    const error = thrown(() => rsChartTemplateDefaults(RS_ACCOUNTS, withoutSaleVat20));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax rs_sale_vat_20');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => rsChartTemplateDefaults(RS_ACCOUNTS, RS_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.rs');
  });
});
