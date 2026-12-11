import { describe, expect, test } from 'bun:test';

import { computeTaxAmountCurrency, computeTotalAmountCurrency } from '@odoo/addon-hr-expense';

import { company, TAX_15, TAX_15B, USD } from './tax-fixtures';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee). Odoo cases: addons/hr_expense/tests/test_expenses.py.

describe('computeTotalAmountCurrency (_compute_total_amount_currency, :567-574)', () => {
  // test_expenses.py:79-84, the creation values of the main flow.
  test('product A: 2 * 800 with a 15% included tax is 1600', () => {
    expect(
      computeTotalAmountCurrency({
        productHasCost: true,
        priceUnit: 800,
        quantity: 2,
        taxes: [TAX_15],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBe(1600);
  });

  test('product B: 160 with two 15% included taxes stays 160', () => {
    expect(
      computeTotalAmountCurrency({
        productHasCost: true,
        priceUnit: 160,
        quantity: 1,
        taxes: [TAX_15, TAX_15B],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBe(160);
  });

  test('a product without cost keeps its total (filtered recordset)', () => {
    // test_expenses.py:83: product C has no cost, the user sets 1000.
    expect(
      computeTotalAmountCurrency({
        productHasCost: false,
        priceUnit: 1000,
        quantity: 1,
        taxes: [TAX_15],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBeNull();
  });
});

describe('computeTaxAmountCurrency (_compute_tax_amount_currency, :743-766)', () => {
  // test_expenses.py:81-84.
  test('1600 at 15% included gives the Odoo tax and untaxed amounts', () => {
    const result = computeTaxAmountCurrency({
      companyId: 1n,
      totalAmountCurrency: 1600,
      taxes: [TAX_15],
      currency: USD,
      company: company(),
      rate: 1,
    });
    expect(result?.taxAmountCurrency).toBeCloseTo(208.7, 2);
    expect(result?.untaxedAmountCurrency).toBe(1391.3);
  });

  test('160 at two 15% included taxes gives 36.92 and 123.08', () => {
    const result = computeTaxAmountCurrency({
      companyId: 1n,
      totalAmountCurrency: 160,
      taxes: [TAX_15, TAX_15B],
      currency: USD,
      company: company(),
      rate: 1,
    });
    expect(result?.taxAmountCurrency).toBe(36.92);
    expect(result?.untaxedAmountCurrency).toBe(123.08);
  });

  test('1000 at 15% gives 130.43 and 869.57', () => {
    const result = computeTaxAmountCurrency({
      companyId: 1n,
      totalAmountCurrency: 1000,
      taxes: [TAX_15],
      currency: USD,
      company: company(),
      rate: 1,
    });
    expect(result?.taxAmountCurrency).toBeCloseTo(130.43, 2);
    expect(result?.untaxedAmountCurrency).toBe(869.57);
  });

  // test_expenses.py:282-284, :291-295, :320-334 (split lines and their taxes).
  test('the split-flow amounts: 500 with both taxes, 300 with one', () => {
    const both = computeTaxAmountCurrency({
      companyId: 1n,
      totalAmountCurrency: 500,
      taxes: [TAX_15, TAX_15B],
      currency: USD,
      company: company(),
      rate: 1,
    });
    expect(both?.taxAmountCurrency).toBe(115.38);
    expect(both?.untaxedAmountCurrency).toBe(384.62);
    const one = computeTaxAmountCurrency({
      companyId: 1n,
      totalAmountCurrency: 300,
      taxes: [TAX_15],
      currency: USD,
      company: company(),
      rate: 1,
    });
    expect(one?.taxAmountCurrency).toBeCloseTo(39.13, 2);
    expect(one?.untaxedAmountCurrency).toBe(260.87);
  });

  test('without a company nothing is assigned', () => {
    expect(
      computeTaxAmountCurrency({
        companyId: null,
        totalAmountCurrency: 1000,
        taxes: [TAX_15],
        currency: USD,
        company: company(),
        rate: 1,
      }),
    ).toBeNull();
  });
});
