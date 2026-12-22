import { describe, expect, test } from 'bun:test';

import { discountAllocationPlan } from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/models/account_move_line.py:58-121.

const base = {
  moveId: 1,
  currencyRate: 1,
  directionSign: 1,
  specialDiscountAmount: 20,
  currencyRounding: 0.01,
  companyCurrencyRounding: 0.01,
  lineAccountId: 10,
  privilegeAccountId: 20,
};

describe('_compute_discount_allocation_needed (account_move_line.py:69-121)', () => {
  test('the discount leaves the line account for the privilege account', () => {
    // test_apply_creates_discount_allocation_entries (test file:927-931).
    const plan = discountAllocationPlan(base);
    expect(plan.dirty).toBe(true);
    expect(plan.needed).toEqual([
      [
        { accountId: 10, moveId: 1, currencyRate: 1 },
        {
          displayType: 'discount',
          name: 'Discount',
          amountCurrency: 20,
          balance: 20,
          analyticDistribution: {},
        },
      ],
      [
        { accountId: 20, moveId: 1, currencyRate: 1 },
        {
          displayType: 'discount',
          name: 'Discount',
          amountCurrency: -20,
          balance: -20,
          analyticDistribution: {},
        },
      ],
    ]);
  });

  test('a privilege without an account allocates nothing', () => {
    const plan = discountAllocationPlan({ ...base, privilegeAccountId: null });
    expect(plan.needed).toBe(false);
    expect(plan.dirty).toBe(true);
  });

  test('a credit note uses the direction sign', () => {
    const plan = discountAllocationPlan({ ...base, directionSign: -1 });
    expect(plan.needed).toEqual([
      [
        { accountId: 10, moveId: 1, currencyRate: 1 },
        expect.objectContaining({ amountCurrency: -20, balance: -20 }),
      ],
      [
        { accountId: 20, moveId: 1, currencyRate: 1 },
        expect.objectContaining({ amountCurrency: 20, balance: 20 }),
      ],
    ]);
  });

  test('multi-currency keeps the line amount and converts the balance', () => {
    // test_apply_privilege_on_multi_currency_invoice (test file:550-578):
    // rate 2.0 means 1 EUR = 0.5 company currency (PHP), 20 EUR = 10 PHP.
    const plan = discountAllocationPlan({ ...base, currencyRate: 2 });
    expect(plan.needed).toEqual([
      [
        { accountId: 10, moveId: 1, currencyRate: 2 },
        expect.objectContaining({ amountCurrency: 20, balance: 10 }),
      ],
      [
        { accountId: 20, moveId: 1, currencyRate: 2 },
        expect.objectContaining({ amountCurrency: -20, balance: -10 }),
      ],
    ]);
  });
});
