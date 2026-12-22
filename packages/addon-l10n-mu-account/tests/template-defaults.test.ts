import { describe, expect, test } from 'bun:test';

import {
  MU_ACCOUNTS,
  MU_TAXES,
  MU_TAX_GROUPS,
  MuDataError,
  muChartTemplateDefaults,
  type MuTemplateDefaultValue,
} from '@odoo/addon-l10n-mu-account';

const literal = (value: string): MuTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): MuTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): MuTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MuTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): MuDataError => {
  try {
    run();
  } catch (error) {
    return error as MuDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('muChartTemplateDefaults (l10n_mu_account template_mu.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(muChartTemplateDefaults()).toEqual({
      // _get_mu_template_data, template_mu.py:9-13
      codeDigits: '6',
      company: {
        // _get_mu_res_company, template_mu.py:16-38
        accountFiscalCountryId: country('base.mu'),
        bankAccountCodePrefix: literal('230'),
        cashAccountCodePrefix: literal('231'),
        transferAccountCodePrefix: literal('232'),
        accountDefaultPosReceivableAccountId: account('mu_pos_receivable'),
        incomeCurrencyExchangeAccountId: account('mu_income_currency_exchange'),
        expenseCurrencyExchangeAccountId: account('mu_expense_currency_exchange'),
        accountJournalEarlyPayDiscountGainAccountId: account('mu_cash_discount_gain'),
        accountJournalEarlyPayDiscountLossAccountId: account('mu_cash_discount_loss'),
        defaultCashDifferenceIncomeAccountId: account('mu_cash_diff_income'),
        defaultCashDifferenceExpenseAccountId: account('mu_cash_diff_expense'),
        accountSaleTaxId: tax('mu_tax_sale_15'),
        accountPurchaseTaxId: tax('mu_tax_purchase_15'),
        expenseAccountId: account('mu_expense'),
        incomeAccountId: account('mu_income'),
        receivableAccountId: account('mu_receivable'),
        payableAccountId: account('mu_payable'),
        accountStockValuationId: account('mu_stock_valuation'),
      },
      accounts: {
        // _get_mu_account_account, template_mu.py:40-47
        mu_stock_valuation: {
          accountStockExpenseId: account('mu_raw_materials'),
          accountStockVariationId: account('mu_change_stock'),
        },
      },
    });
  });

  test('every xmlid target is a record of the MU bundle', () => {
    const defaults = muChartTemplateDefaults();
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    const accountXmlids = new Set(MU_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(MU_TAXES.map((row) => row.xmlid));
    expect(rows.filter((value) => value.kind === 'ref')).toHaveLength(17);
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(value.xmlid).toBe('base.mu');
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = MU_ACCOUNTS.filter((row) => row.xmlid !== 'mu_payable');
    const error = thrown(() => muChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(MuDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account mu_payable');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = MU_TAXES.filter((row) => row.xmlid !== 'mu_tax_sale_15');
    const error = thrown(() => muChartTemplateDefaults(MU_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax mu_tax_sale_15');
  });

  test('the account mapping key missing from the bundle fails closed', () => {
    const withoutStockValuation = MU_ACCOUNTS.filter((row) => row.xmlid !== 'mu_stock_valuation');
    const error = thrown(() => muChartTemplateDefaults(withoutStockValuation));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.mu_stock_valuation');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => muChartTemplateDefaults(MU_ACCOUNTS, MU_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mu');
  });
});
