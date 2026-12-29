import { describe, expect, test } from 'bun:test';

import {
  computeExpensePolicyTooltip,
  computeReinvoicePolicy,
  computeVisibleReinvoicePolicy,
} from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/models/product_template.py
// (pinned 67611077d3ee): _compute_expense_policy_tooltip :12-29,
// _compute_visible_reinvoice_policy :31-35, _compute_reinvoice_policy :37-40.
// sale_expense ships no direct test for these computes.

describe('computeExpensePolicyTooltip (_compute_expense_policy_tooltip, :12-29)', () => {
  test('no tooltip for a non-expensable product or no policy', () => {
    expect(
      computeExpensePolicyTooltip({ canBeExpensed: false, reinvoicePolicy: 'cost' }),
    ).toBeNull();
    expect(computeExpensePolicyTooltip({ canBeExpensed: true, reinvoicePolicy: null })).toBeNull();
  });

  test('each policy has its message', () => {
    expect(computeExpensePolicyTooltip({ canBeExpensed: true, reinvoicePolicy: 'no' })).toBe(
      'Expenses of this product may not be added to a Sales Order.',
    );
    expect(computeExpensePolicyTooltip({ canBeExpensed: true, reinvoicePolicy: 'cost' })).toBe(
      'Expenses will be added to the Sales Order at their actual cost when posted.',
    );
    expect(
      computeExpensePolicyTooltip({ canBeExpensed: true, reinvoicePolicy: 'sales_price' }),
    ).toBe(
      'Expenses will be added to the Sales Order at their sales price (product price, pricelist, etc.) when posted.',
    );
  });

  test('an unknown policy leaves the field unset', () => {
    expect(
      computeExpensePolicyTooltip({ canBeExpensed: true, reinvoicePolicy: 'other' }),
    ).toBeNull();
  });
});

describe('computeVisibleReinvoicePolicy (_compute_visible_reinvoice_policy, :31-35)', () => {
  test('an HR expense user sees the policy on expensable products', () => {
    expect(
      computeVisibleReinvoicePolicy({
        visibleReinvoicePolicy: false,
        canBeExpensed: true,
        hasExpenseUserGroup: true,
      }),
    ).toBe(true);
  });

  test('non-expensable products and other users keep the base value', () => {
    expect(
      computeVisibleReinvoicePolicy({
        visibleReinvoicePolicy: false,
        canBeExpensed: false,
        hasExpenseUserGroup: true,
      }),
    ).toBe(false);
    expect(
      computeVisibleReinvoicePolicy({
        visibleReinvoicePolicy: true,
        canBeExpensed: true,
        hasExpenseUserGroup: false,
      }),
    ).toBe(true);
  });
});

describe('computeReinvoicePolicy (_compute_reinvoice_policy, :37-40)', () => {
  test('a non-expensable product has no policy', () => {
    expect(computeReinvoicePolicy({ reinvoicePolicy: 'sales_price', canBeExpensed: false })).toBe(
      'no',
    );
  });

  test('an expensable product keeps the base policy', () => {
    expect(computeReinvoicePolicy({ reinvoicePolicy: 'cost', canBeExpensed: true })).toBe('cost');
  });
});
