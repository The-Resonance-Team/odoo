import { describe, expect, test } from 'bun:test';

import {
  FI_ACCOUNTS,
  FI_TAX_GROUPS,
  FI_TAXES,
  FiError,
  fiChartTemplateDefaults,
  type FiChartTemplateDefaults,
} from '@odoo/addon-l10n-fi';

const defaults = fiChartTemplateDefaults();

function refOf(mapping: FiChartTemplateDefaults['company'], field: string) {
  const value = mapping[field];
  if (!value || value.kind !== 'ref') throw new Error(`${field} is not a ref`);
  return `${value.model}:${value.xmlid}`;
}

describe('Finnish chart-template defaults', () => {
  test('code_digits is 4', () => {
    expect(defaults.codeDigits).toBe('4');
  });

  test('maps every _get_fi_res_company field', () => {
    expect(Object.keys(defaults.company)).toHaveLength(16);
    expect(refOf(defaults.company, 'account_fiscal_country_id')).toBe('res.country:base.fi');
    expect(refOf(defaults.company, 'account_default_pos_receivable_account_id')).toBe(
      'account.account:account_1701',
    );
    expect(refOf(defaults.company, 'income_currency_exchange_account_id')).toBe(
      'account.account:account_3500',
    );
    expect(refOf(defaults.company, 'expense_currency_exchange_account_id')).toBe(
      'account.account:account_4380',
    );
    expect(refOf(defaults.company, 'account_journal_early_pay_discount_loss_account_id')).toBe(
      'account.account:account_4230',
    );
    expect(refOf(defaults.company, 'account_journal_early_pay_discount_gain_account_id')).toBe(
      'account.account:account_3500',
    );
    expect(refOf(defaults.company, 'account_sale_tax_id')).toBe(
      'account.tax:tax_dom_sales_goods_25_5',
    );
    expect(refOf(defaults.company, 'account_purchase_tax_id')).toBe(
      'account.tax:tax_dom_purchase_goods_25_5',
    );
    expect(refOf(defaults.company, 'expense_account_id')).toBe('account.account:account_4000');
    expect(refOf(defaults.company, 'income_account_id')).toBe('account.account:account_3000');
    expect(refOf(defaults.company, 'receivable_account_id')).toBe('account.account:account_1701');
    expect(refOf(defaults.company, 'payable_account_id')).toBe('account.account:account_2871');
    expect(refOf(defaults.company, 'account_stock_valuation_id')).toBe(
      'account.account:account_1501',
    );
    expect(defaults.company['bank_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '1921',
    });
    expect(defaults.company['cash_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '1910',
    });
    expect(defaults.company['transfer_account_code_prefix']).toEqual({
      kind: 'literal',
      value: '1950',
    });
  });

  test('maps the account_1501 stock overrides', () => {
    expect(Object.keys(defaults.accounts)).toEqual(['account_1501']);
    const fields = defaults.accounts['account_1501'];
    expect(fields?.['account_stock_expense_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_4000',
    });
    expect(fields?.['account_stock_variation_id']).toEqual({
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_4400',
    });
  });

  test('every shipped target resolves', () => {
    expect(() => fiChartTemplateDefaults(FI_ACCOUNTS, FI_TAXES, FI_TAX_GROUPS)).not.toThrow();
  });

  test('fails closed on a missing account, tax or country target', () => {
    const cases = [
      () => fiChartTemplateDefaults([], FI_TAXES, FI_TAX_GROUPS),
      () => fiChartTemplateDefaults(FI_ACCOUNTS, [], FI_TAX_GROUPS),
      () => fiChartTemplateDefaults(FI_ACCOUNTS, FI_TAXES, []),
    ];
    for (const run of cases) {
      try {
        run();
        throw new Error('expected a throw');
      } catch (error) {
        expect(error).toBeInstanceOf(FiError);
        expect((error as FiError).code).toBe('unknown_template_default_target');
      }
    }
  });
});
