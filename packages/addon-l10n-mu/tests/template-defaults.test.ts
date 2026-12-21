import { describe, expect, test } from 'bun:test';

import {
  MU_ACCOUNTS,
  MU_TAXES,
  MU_TAX_GROUPS,
  MuDataError,
  muChartTemplateDefaults,
  type MuTemplateDefaultValue,
} from '@odoo/addon-l10n-mu';

const literal = (value: string): MuTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): MuTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

function thrown(run: () => unknown): MuDataError {
  try {
    run();
  } catch (error) {
    return error as MuDataError;
  }
  throw new Error('expected the mapping to throw');
}

describe('MU chart-template defaults (template_mu.py:12-50)', () => {
  test('code_digits is 6', () => {
    expect(muChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('company mapping equals _get_mu_res_company', () => {
    expect(muChartTemplateDefaults().company).toEqual({
      accountFiscalCountryId: ref('res.country', 'base.mu'),
      bankAccountCodePrefix: literal('230'),
      cashAccountCodePrefix: literal('231'),
      transferAccountCodePrefix: literal('232'),
      accountDefaultPosReceivableAccountId: ref('account.account', 'mu_pos_receivable'),
      incomeCurrencyExchangeAccountId: ref('account.account', 'mu_income_currency_exchange'),
      expenseCurrencyExchangeAccountId: ref('account.account', 'mu_expense_currency_exchange'),
      accountJournalEarlyPayDiscountGainAccountId: ref('account.account', 'mu_cash_discount_gain'),
      accountJournalEarlyPayDiscountLossAccountId: ref('account.account', 'mu_cash_discount_loss'),
      defaultCashDifferenceIncomeAccountId: ref('account.account', 'mu_cash_diff_income'),
      defaultCashDifferenceExpenseAccountId: ref('account.account', 'mu_cash_diff_expense'),
      accountSaleTaxId: ref('account.tax', 'mu_tax_sale_15'),
      accountPurchaseTaxId: ref('account.tax', 'mu_tax_purchase_15'),
      expenseAccountId: ref('account.account', 'mu_expense'),
      incomeAccountId: ref('account.account', 'mu_income'),
      receivableAccountId: ref('account.account', 'mu_receivable'),
      payableAccountId: ref('account.account', 'mu_payable'),
      accountStockValuationId: ref('account.account', 'mu_stock_valuation'),
    });
  });

  test('account mapping equals _get_mu_account_account', () => {
    expect(muChartTemplateDefaults().accounts).toEqual({
      mu_stock_valuation: {
        accountStockExpenseId: ref('account.account', 'mu_raw_materials'),
        accountStockVariationId: ref('account.account', 'mu_change_stock'),
      },
    });
  });

  test('every shipped default target resolves', () => {
    const defaults = muChartTemplateDefaults();
    const companyRefs = Object.values(defaults.company).filter((v) => v.kind === 'ref');
    expect(companyRefs).toHaveLength(15);
    expect(MU_ACCOUNTS.some((a) => a.xmlid === 'mu_pos_receivable')).toBe(true);
    expect(MU_TAXES.some((t) => t.xmlid === 'mu_tax_sale_15')).toBe(true);
    expect(MU_TAX_GROUPS.every((g) => g.countryCode === 'MU')).toBe(true);
  });

  test('a missing company account fails closed', () => {
    const accounts = MU_ACCOUNTS.filter((a) => a.xmlid !== 'mu_income');
    const error = thrown(() => muChartTemplateDefaults(accounts));
    expect(error).toBeInstanceOf(MuDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.incomeAccountId');
    expect(error.message).toContain('account.account mu_income');
  });

  test('a missing tax fails closed', () => {
    const taxes = MU_TAXES.filter((t) => t.xmlid !== 'mu_tax_purchase_15');
    const error = thrown(() => muChartTemplateDefaults(MU_ACCOUNTS, taxes));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
  });

  test('a missing country fails closed', () => {
    const error = thrown(() => muChartTemplateDefaults(MU_ACCOUNTS, MU_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mu');
  });

  test('a missing account-mapping key fails closed', () => {
    const accounts = MU_ACCOUNTS.filter((a) => a.xmlid !== 'mu_stock_valuation');
    const error = thrown(() => muChartTemplateDefaults(accounts));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain(
      'account.mu_stock_valuation -> account.account mu_stock_valuation',
    );
  });

  test('a missing account-mapping target fails closed', () => {
    const accounts = MU_ACCOUNTS.filter((a) => a.xmlid !== 'mu_raw_materials');
    const error = thrown(() => muChartTemplateDefaults(accounts));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.mu_stock_valuation.accountStockExpenseId');
  });
});
