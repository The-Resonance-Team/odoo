import { describe, expect, test } from 'bun:test';

import {
  RW_ACCOUNTS,
  RwTemplateError,
  rwChartTemplateDefaults,
  type RwTemplateDefaultValue,
} from '@odoo/addon-l10n-rw';

const defaults = rwChartTemplateDefaults();

const refOf = (field: string): RwTemplateDefaultValue => {
  const value = defaults.company[field];
  if (!value) throw new Error(`missing default ${field}`);
  return value;
};

describe('chart-template defaults (template_rw.py)', () => {
  test('code_digits is 4 (template_rw.py:10-13)', () => {
    expect(defaults.codeDigits).toBe('4');
  });

  test('every res.company default of template_rw.py:19-33 is present, in source order', () => {
    expect(Object.keys(defaults.company)).toEqual([
      'account_fiscal_country_id',
      'cash_account_code_prefix',
      'bank_account_code_prefix',
      'transfer_account_code_prefix',
      'account_default_pos_receivable_account_id',
      'income_currency_exchange_account_id',
      'expense_currency_exchange_account_id',
      'deferred_revenue_account_id',
      'deferred_expense_account_id',
      'account_sale_tax_id',
      'account_purchase_tax_id',
      'expense_account_id',
      'income_account_id',
      'receivable_account_id',
      'payable_account_id',
    ]);
  });

  test('the three code prefixes are literals', () => {
    expect(refOf('cash_account_code_prefix')).toEqual({ kind: 'literal', value: '101' });
    expect(refOf('bank_account_code_prefix')).toEqual({ kind: 'literal', value: '103' });
    expect(refOf('transfer_account_code_prefix')).toEqual({ kind: 'literal', value: '105' });
  });

  test('account and tax references name their bundle rows', () => {
    expect(refOf('account_fiscal_country_id')).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.rw',
    });
    const refs = Object.fromEntries(
      Object.entries(defaults.company)
        .filter(([, value]) => value.kind === 'ref')
        .map(([field, value]) => [field, value.kind === 'ref' ? value.xmlid : '']),
    );
    expect(refs).toEqual({
      account_fiscal_country_id: 'base.rw',
      account_default_pos_receivable_account_id: 'rw_155',
      income_currency_exchange_account_id: 'rw_671',
      expense_currency_exchange_account_id: 'rw_672',
      deferred_revenue_account_id: 'rw_181',
      deferred_expense_account_id: 'rw_342',
      account_sale_tax_id: 'VAT_S_IN_RW_18',
      account_purchase_tax_id: 'VAT_P_IN_RW_18',
      expense_account_id: 'rw_510',
      income_account_id: 'rw_400',
      receivable_account_id: 'rw_190',
      payable_account_id: 'rw_311',
    });
  });

  test('the referenced rows keep their Odoo meaning (including the swapped deferrals)', () => {
    const account = (xmlid: string) => RW_ACCOUNTS.find((row) => row.xmlid === xmlid);
    expect(account('rw_181')).toMatchObject({
      name: { en_US: 'Prepaid Expense' },
      accountType: 'asset_current',
    });
    expect(account('rw_342')).toMatchObject({
      name: { en_US: 'Deferred Income (Unearned Revenue)' },
      accountType: 'liability_current',
    });
    // Odoo maps deferred_revenue to the asset and deferred_expense to the
    // liability; the port keeps that mapping rather than swapping it back.
    expect(refOf('deferred_revenue_account_id')).toMatchObject({ xmlid: 'rw_181' });
    expect(refOf('deferred_expense_account_id')).toMatchObject({ xmlid: 'rw_342' });
    expect(account('rw_190')).toMatchObject({ accountType: 'asset_receivable' });
    expect(account('rw_311')).toMatchObject({ accountType: 'liability_payable' });
    expect(defaults.company['account_sale_tax_id']).toMatchObject({ model: 'account.tax' });
    expect(defaults.company['account_purchase_tax_id']).toMatchObject({ model: 'account.tax' });
  });

  test('a bundle missing a target fails closed with a typed error', () => {
    const withoutPos = RW_ACCOUNTS.filter((row) => row.xmlid !== 'rw_155');
    let caught: unknown;
    try {
      rwChartTemplateDefaults(withoutPos);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RwTemplateError);
    expect((caught as RwTemplateError).code).toBe('unknown_template_default_target');
    expect((caught as RwTemplateError).message).toContain(
      'company.account_default_pos_receivable_account_id',
    );
    expect((caught as RwTemplateError).message).toContain('rw_155');
  });
});
