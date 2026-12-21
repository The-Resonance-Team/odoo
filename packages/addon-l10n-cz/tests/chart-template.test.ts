import { describe, expect, test } from 'bun:test';

import {
  CZ_ACCOUNTS,
  CZ_DEMO_MOVE_KEYS,
  czChartTemplateDefaults,
  czDemoMoveTaxableSupplyDates,
  type CzTemplateDefaultValue,
} from '@odoo/addon-l10n-cz';

const literal = (value: string): CzTemplateDefaultValue => ({ kind: 'literal', value });
const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): CzTemplateDefaultValue => ({ kind: 'ref', model, xmlid });

// Values transcribed from odoo-old/addons/l10n_cz/models/template_cz.py.
describe('czChartTemplateDefaults (template_cz.py)', () => {
  test('code_digits is 6 (template_cz.py:10-14)', () => {
    expect(czChartTemplateDefaults().codeDigits).toBe('6');
  });

  test('the company mapping is every default of _get_cz_res_company', () => {
    const { company } = czChartTemplateDefaults();
    expect(Object.keys(company)).toHaveLength(17);
    expect(company['account_fiscal_country_id']).toEqual(ref('res.country', 'base.cz'));
    expect(company['bank_account_code_prefix']).toEqual(literal('221'));
    expect(company['cash_account_code_prefix']).toEqual(literal('211'));
    expect(company['transfer_account_code_prefix']).toEqual(literal('261'));
    expect(company['income_currency_exchange_account_id']).toEqual(
      ref('account.account', 'chart_cz_663000'),
    );
    expect(company['expense_currency_exchange_account_id']).toEqual(
      ref('account.account', 'chart_cz_563000'),
    );
    expect(company['account_journal_suspense_account_id']).toEqual(
      ref('account.account', 'chart_cz_261000'),
    );
    expect(company['account_default_pos_receivable_account_id']).toEqual(
      ref('account.account', 'chart_cz_311001'),
    );
    expect(company['account_sale_tax_id']).toEqual(
      ref('account.tax', 'l10n_cz_21_domestic_supplies'),
    );
    expect(company['account_purchase_tax_id']).toEqual(
      ref('account.tax', 'l10n_cz_21_receipt_domestic_supplies'),
    );
    expect(company['account_stock_valuation_id']).toEqual(
      ref('account.account', 'chart_cz_131000'),
    );
  });

  test('the account mapping is every default of _get_cz_account_account', () => {
    const { accounts } = czChartTemplateDefaults();
    expect(Object.keys(accounts).sort()).toEqual([
      'chart_cz_021000',
      'chart_cz_022100',
      'chart_cz_022200',
      'chart_cz_022300',
      'chart_cz_022400',
      'chart_cz_022500',
      'chart_cz_022510',
      'chart_cz_022900',
      'chart_cz_131000',
    ]);
    expect(accounts['chart_cz_131000']).toEqual({
      account_stock_expense_id: ref('account.account', 'chart_cz_504000'),
      account_stock_variation_id: ref('account.account', 'chart_cz_583000'),
    });
    expect(accounts['chart_cz_021000']).toEqual({
      asset_depreciation_account_id: ref('account.account', 'chart_cz_081000'),
      asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
    });
    expect(accounts['chart_cz_022900']).toEqual({
      asset_depreciation_account_id: ref('account.account', 'chart_cz_082900'),
      asset_expense_account_id: ref('account.account', 'chart_cz_551000'),
    });
  });

  test('a default pointing outside the bundle fails closed', () => {
    const withoutAccount = CZ_ACCOUNTS.filter((account) => account.xmlid !== 'chart_cz_081000');
    expect(() => czChartTemplateDefaults(withoutAccount)).toThrow(
      'unknown_template_default_target: account.chart_cz_021000.asset_depreciation_account_id',
    );
  });
});

describe('czDemoMoveTaxableSupplyDates (template_cz.py:40-67)', () => {
  test('the 18 demo move keys are the source list', () => {
    expect(CZ_DEMO_MOVE_KEYS).toHaveLength(18);
    expect(CZ_DEMO_MOVE_KEYS[0]).toBe('demo_invoice_1');
    expect(CZ_DEMO_MOVE_KEYS.at(-1)).toBe('demo_move_auto_reconcile_7');
  });

  test('listed moves with an invoice date copy it onto taxable_supply_date', () => {
    const result = czDemoMoveTaxableSupplyDates({
      demo_invoice_1: { invoiceDate: '2024-01-31', name: 'INV/1' },
      demo_invoice_2: { invoiceDate: null },
      demo_invoice_4: { invoiceDate: '2024-02-29' },
    });
    expect(result['demo_invoice_1']).toEqual({
      invoiceDate: '2024-01-31',
      name: 'INV/1',
      taxableSupplyDate: '2024-01-31',
    });
    expect(result['demo_invoice_2']).toEqual({ invoiceDate: null });
    // demo_invoice_4 is not in the list: it keeps its values untouched.
    expect(result['demo_invoice_4']).toEqual({ invoiceDate: '2024-02-29' });
  });

  test('the input map is not mutated', () => {
    const moves = { demo_invoice_1: { invoiceDate: '2024-01-31' } };
    czDemoMoveTaxableSupplyDates(moves);
    expect(moves.demo_invoice_1).toEqual({ invoiceDate: '2024-01-31' });
  });
});
