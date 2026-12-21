import { describe, expect, test } from 'bun:test';

import {
  CY_ACCOUNTS,
  CY_TAXES,
  CY_TAX_GROUPS,
  CyTemplateDefaultError,
  cyChartTemplateDefaults,
  type CyTemplateDefaultValue,
} from '@odoo/addon-l10n-cy';

const literal = (value: string): CyTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): CyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const taxRef = (xmlid: string): CyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CyTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): CyTemplateDefaultError => {
  try {
    run();
  } catch (error) {
    return error as CyTemplateDefaultError;
  }
  throw new Error('expected the mapping to throw');
};

describe('cyChartTemplateDefaults (l10n_cy template_cy.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(cyChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_cy_res_company, template_cy.py:14-33
        account_fiscal_country_id: country('base.cy'),
        bank_account_code_prefix: literal('1200'),
        cash_account_code_prefix: literal('1231'),
        transfer_account_code_prefix: literal('1261'),
        account_default_pos_receivable_account_id: account('cy_1100'),
        income_currency_exchange_account_id: account('cy_7910'),
        expense_currency_exchange_account_id: account('cy_7910'),
        account_sale_tax_id: taxRef('VAT_S_IN_CY_19_G'),
        account_purchase_tax_id: taxRef('VAT_P_IN_CY_19_G'),
        expense_account_id: account('cy_5100'),
        income_account_id: account('cy_4000'),
        receivable_account_id: account('cy_1100'),
        payable_account_id: account('cy_2100'),
        account_stock_valuation_id: account('cy_1020'),
      },
      accounts: {
        // _get_cy_account_account, template_cy.py:35-41
        cy_1020: { account_stock_variation_id: account('cy_5000') },
      },
    });
  });

  test('every xmlid target is a record of the CY bundle', () => {
    const defaults = cyChartTemplateDefaults();
    const accountXmlids = new Set(CY_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CY_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      CY_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const withoutPayable = CY_ACCOUNTS.filter((row) => row.xmlid !== 'cy_2100');
    const error = thrown(() => cyChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(CyTemplateDefaultError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payable_account_id');
    expect(error.message).toContain('account.account cy_2100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = CY_TAXES.filter((row) => row.xmlid !== 'VAT_S_IN_CY_19_G');
    const error = thrown(() => cyChartTemplateDefaults(CY_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_sale_tax_id');
    expect(error.message).toContain('account.tax VAT_S_IN_CY_19_G');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => cyChartTemplateDefaults(CY_ACCOUNTS, CY_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.account_fiscal_country_id');
    expect(error.message).toContain('res.country base.cy');
  });

  test('the account-level default is checked too', () => {
    const withoutStockVariation = CY_ACCOUNTS.filter((row) => row.xmlid !== 'cy_5000');
    const error = thrown(() => cyChartTemplateDefaults(withoutStockVariation));
    expect(error.message).toContain('account.cy_1020.account_stock_variation_id');
  });
});
