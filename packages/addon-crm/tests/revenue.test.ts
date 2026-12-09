import { describe, expect, test } from 'bun:test';

import {
  computeProratedRevenue,
  computeRecurringRevenueMonthly,
  computeRecurringRevenueMonthlyProrated,
  computeRecurringRevenueProrated,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py:518-536.

describe('computeProratedRevenue', () => {
  test('expected revenue at the probability', () => {
    expect(computeProratedRevenue({ expectedRevenue: 1000, probability: 50 })).toBe(500);
    expect(computeProratedRevenue({ expectedRevenue: 200, probability: 33.49 })).toBe(66.98);
  });

  test('rounds like Python round, half to even', () => {
    // Odoo calls Python's round, not float_round: 0.125 is a tie rounded to
    // the even hundredth 0.12.
    expect(computeProratedRevenue({ expectedRevenue: 0.125, probability: 100 })).toBe(0.12);
    // 2.675 is stored just below the tie, so it rounds down.
    expect(computeProratedRevenue({ expectedRevenue: 2.675, probability: 100 })).toBe(2.67);
  });

  test('unset values are zero', () => {
    expect(computeProratedRevenue({ expectedRevenue: null, probability: 50 })).toBe(0);
    expect(computeProratedRevenue({ expectedRevenue: 100, probability: null })).toBe(0);
    expect(computeProratedRevenue({ expectedRevenue: null, probability: null })).toBe(0);
  });
});

describe('computeRecurringRevenueMonthly', () => {
  test('spreads the recurring revenue over the plan months', () => {
    expect(computeRecurringRevenueMonthly({ recurringRevenue: 1200, numberOfMonths: 12 })).toBe(
      100,
    );
    expect(computeRecurringRevenueMonthly({ recurringRevenue: 1200, numberOfMonths: 36 })).toBe(
      1200 / 36,
    );
  });

  test('no plan or zero months divides by one', () => {
    expect(computeRecurringRevenueMonthly({ recurringRevenue: 1200, numberOfMonths: null })).toBe(
      1200,
    );
    expect(computeRecurringRevenueMonthly({ recurringRevenue: 1200, numberOfMonths: 0 })).toBe(
      1200,
    );
  });

  test('unset recurring revenue is zero', () => {
    expect(computeRecurringRevenueMonthly({ recurringRevenue: null, numberOfMonths: 12 })).toBe(0);
  });
});

describe('computeRecurringRevenueMonthlyProrated', () => {
  test('monthly revenue at the probability, unrounded', () => {
    expect(
      computeRecurringRevenueMonthlyProrated({ recurringRevenueMonthly: 100, probability: 50 }),
    ).toBe(50);
    expect(
      computeRecurringRevenueMonthlyProrated({ recurringRevenueMonthly: null, probability: 50 }),
    ).toBe(0);
  });
});

describe('computeRecurringRevenueProrated', () => {
  test('recurring revenue at the probability, unrounded', () => {
    expect(computeRecurringRevenueProrated({ recurringRevenue: 1200, probability: 50 })).toBe(600);
    expect(computeRecurringRevenueProrated({ recurringRevenue: null, probability: 50 })).toBe(0);
    expect(computeRecurringRevenueProrated({ recurringRevenue: 1200, probability: null })).toBe(0);
  });
});
