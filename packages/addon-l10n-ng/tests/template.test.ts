import { describe, expect, test } from 'bun:test';

import {
  NG_WITHHOLDING_ACCOUNTS,
  NgTemplateError,
  ngAccountAccount,
  ngResCompany,
  ngTemplateData,
} from '@odoo/addon-l10n-ng';

const thrown = (run: () => unknown): NgTemplateError => {
  try {
    run();
  } catch (error) {
    return error as NgTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

// Transcribed from addons/account/data/template/account.account-generic_coa.csv
// (Odoo 20), a subset covering the accounts template_ng.py touches.
const GENERIC_ACCOUNTS = {
  stock_valuation: {
    name: 'Inventory Valuation',
    code: '1101',
    account_type: 'asset_current',
    tag_ids: 'account.account_tag_non_applicable',
    reconcile: false,
    non_trade: false,
  },
  expense: {
    name: 'Expenses',
    code: '6000',
    account_type: 'expense',
    tag_ids: 'account.account_tag_operating',
    reconcile: false,
    non_trade: false,
  },
  stock_variation: {
    name: 'Inventory Variation',
    code: '110200',
    account_type: 'asset_current',
    tag_ids: 'account.account_tag_non_applicable',
    reconcile: false,
    non_trade: false,
  },
  receivable: {
    name: 'Receivable',
    code: '1212',
    account_type: 'asset_receivable',
    tag_ids: '',
    reconcile: true,
    non_trade: false,
  },
} as const;

// template_generic_coa.py:25-60 (_get_generic_coa_res_company).
const GENERIC_COMPANY = {
  anglo_saxon_accounting: true,
  account_fiscal_country_id: 'base.us',
  bank_account_code_prefix: '1014',
  cash_account_code_prefix: '1015',
  transfer_account_code_prefix: '1017',
  account_default_pos_receivable_account_id: 'pos_receivable',
  income_currency_exchange_account_id: 'income_currency_exchange',
  expense_currency_exchange_account_id: 'expense_currency_exchange',
  default_cash_difference_income_account_id: 'cash_diff_income',
  default_cash_difference_expense_account_id: 'cash_diff_expense',
  account_journal_early_pay_discount_loss_account_id: 'cash_discount_loss',
  account_journal_early_pay_discount_gain_account_id: 'cash_discount_gain',
  expense_account_id: 'expense',
  income_account_id: 'income',
  receivable_account_id: 'receivable',
  payable_account_id: 'payable',
  deferred_expense_account_id: 'prepayments',
  account_stock_valuation_id: 'stock_valuation',
  account_production_wip_account_id: 'wip',
  account_production_wip_overhead_account_id: 'cost_of_production',
  account_bills_to_receive_id: 'accrued_expenses',
  account_billed_not_received_id: 'prepayments',
  account_invoices_to_issue_id: 'accrued_income',
  account_invoiced_not_delivered_id: 'deferred_revenue',
} as const;

describe('ngTemplateData (template_ng.py:49-56)', () => {
  test('the generic template data has only name and country, so the result is empty', () => {
    expect(ngTemplateData({ name: 'Generic (Minimal) Chart of Accounts', country: null })).toEqual(
      {},
    );
  });

  test('every other value is prefixed and dropped keys are only name and country', () => {
    expect(ngTemplateData({ code_digits: 3, name: 'x', country: 'base.us', other: 'y' })).toEqual({
      code_digits: 'l10n_ng_3',
      other: 'l10n_ng_y',
    });
  });

  test('values stringify like Python', () => {
    expect(ngTemplateData({ a: true, b: false, c: null, d: 1.5 })).toEqual({
      a: 'l10n_ng_True',
      b: 'l10n_ng_False',
      c: 'l10n_ng_None',
      d: 'l10n_ng_1.5',
    });
  });

  test('a list value is not something a template dict carries and fails closed', () => {
    const error = thrown(() => ngTemplateData({ a: ['x'] }));
    expect(error).toBeInstanceOf(NgTemplateError);
    expect(error.code).toBe('unsupported_template_value');
  });
});

describe('ngAccountAccount (template_ng.py:14-47)', () => {
  test('prefixes every generic account xmlid', () => {
    const result = ngAccountAccount(GENERIC_ACCOUNTS);
    expect(Object.keys(result).slice(0, 4)).toEqual([
      'l10n_ng_stock_valuation',
      'l10n_ng_expense',
      'l10n_ng_stock_variation',
      'l10n_ng_receivable',
    ]);
    expect(result['l10n_ng_expense']).toEqual(GENERIC_ACCOUNTS.expense);
  });

  test('points stock valuation at the NG expense and variation accounts', () => {
    const result = ngAccountAccount(GENERIC_ACCOUNTS);
    expect(result['l10n_ng_stock_valuation']).toMatchObject({
      code: '1101',
      account_stock_expense_id: 'l10n_ng_expense',
      account_stock_variation_id: 'l10n_ng_stock_variation',
    });
  });

  test('adds the four withholding accounts with their Odoo fields', () => {
    const result = ngAccountAccount(GENERIC_ACCOUNTS);
    expect(Object.keys(result)).toHaveLength(8);
    expect(result['l10n_ng_withholding']).toEqual({
      name: { en_US: 'Withholding Tax on Purchases' },
      code: '252001',
      account_type: 'liability_current',
      reconcile: false,
    });
    expect(result['l10n_ng_withholding_transitional']).toEqual({
      name: { en_US: 'Withholding Tax on Purchases - Transition Account' },
      code: '252002',
      account_type: 'liability_current',
      reconcile: true,
    });
    expect(result['l10n_ng_withholding_payable']).toMatchObject({
      code: '252003',
      account_type: 'liability_payable',
      non_trade: true,
    });
    expect(result['l10n_ng_withholding_receivable']).toMatchObject({
      code: '252004',
      account_type: 'asset_receivable',
      non_trade: true,
    });
    // Odoo names the receivable account "Withholding Tax Payable" too.
    expect(result['l10n_ng_withholding_receivable']?.name).toEqual({
      en_US: 'Withholding Tax Payable',
    });
    expect(NG_WITHHOLDING_ACCOUNTS.map((account) => account.xmlid)).toEqual([
      'l10n_ng_withholding',
      'l10n_ng_withholding_transitional',
      'l10n_ng_withholding_payable',
      'l10n_ng_withholding_receivable',
    ]);
  });

  test('does not mutate the generic input', () => {
    const input = { stock_valuation: { code: '1101' } };
    ngAccountAccount(input);
    expect(input.stock_valuation).toEqual({ code: '1101' });
  });

  test('a generic COA without stock_valuation fails closed', () => {
    const error = thrown(() => ngAccountAccount({ expense: { code: '6000' } }));
    expect(error).toBeInstanceOf(NgTemplateError);
    expect(error.code).toBe('missing_stock_valuation');
  });
});

describe('ngResCompany (template_ng.py:58-73)', () => {
  test('sets the NG fiscal country and stock valuation, then prefixes account_id fields', () => {
    expect(ngResCompany(GENERIC_COMPANY)).toEqual({
      anglo_saxon_accounting: true,
      account_fiscal_country_id: 'base.ng',
      bank_account_code_prefix: '1014',
      cash_account_code_prefix: '1015',
      transfer_account_code_prefix: '1017',
      account_default_pos_receivable_account_id: 'l10n_ng_pos_receivable',
      income_currency_exchange_account_id: 'l10n_ng_income_currency_exchange',
      expense_currency_exchange_account_id: 'l10n_ng_expense_currency_exchange',
      default_cash_difference_income_account_id: 'l10n_ng_cash_diff_income',
      default_cash_difference_expense_account_id: 'l10n_ng_cash_diff_expense',
      account_journal_early_pay_discount_loss_account_id: 'l10n_ng_cash_discount_loss',
      account_journal_early_pay_discount_gain_account_id: 'l10n_ng_cash_discount_gain',
      expense_account_id: 'l10n_ng_expense',
      income_account_id: 'l10n_ng_income',
      receivable_account_id: 'l10n_ng_receivable',
      payable_account_id: 'l10n_ng_payable',
      deferred_expense_account_id: 'l10n_ng_prepayments',
      account_stock_valuation_id: 'l10n_ng_stock_valuation',
      account_production_wip_account_id: 'l10n_ng_wip',
      account_production_wip_overhead_account_id: 'l10n_ng_cost_of_production',
      account_bills_to_receive_id: 'accrued_expenses',
      account_billed_not_received_id: 'prepayments',
      account_invoices_to_issue_id: 'accrued_income',
      account_invoiced_not_delivered_id: 'deferred_revenue',
    });
  });

  test('the fiscal country and stock valuation fields are not account_id fields', () => {
    const result = ngResCompany({ account_fiscal_country_id: 'base.us' });
    expect(result['account_fiscal_country_id']).toBe('base.ng');
    expect(result['account_stock_valuation_id']).toBe('l10n_ng_stock_valuation');
  });

  test('does not mutate the generic input', () => {
    const input = { receivable_account_id: 'receivable' };
    ngResCompany(input);
    expect(input.receivable_account_id).toBe('receivable');
  });
});
