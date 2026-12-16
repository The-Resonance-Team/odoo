import { describe, expect, test } from 'bun:test';

import { computeCostsHourAccountIds } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/mrp_workcenter.py:15-20.
// Odoo case: test_analytic_account.py:51-68 (a workcenter without a distribution).
describe('computeCostsHourAccountIds (mrp_workcenter.py:15-20)', () => {
  test('no distribution gives no accounts', () => {
    expect(computeCostsHourAccountIds(null, new Set([1n]))).toEqual([]);
    expect(computeCostsHourAccountIds(undefined, new Set([1n]))).toEqual([]);
    expect(computeCostsHourAccountIds({}, new Set([1n]))).toEqual([]);
  });

  test('only existing accounts survive', () => {
    expect(computeCostsHourAccountIds({ '5': 50, '6,7': 50 }, new Set([6n, 7n, 9n]))).toEqual([
      6n,
      7n,
    ]);
  });

  test('ids are deduplicated across keys', () => {
    expect(computeCostsHourAccountIds({ '5': 50, '5,6': 50 }, new Set([5n, 6n]))).toEqual([5n, 6n]);
  });
});
