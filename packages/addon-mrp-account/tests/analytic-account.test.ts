import { describe, expect, test } from 'bun:test';

import { computeBomCount, computeProductionCount, computeWorkorderCount } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/analytic_account.py:18-31.

describe('analytic account counts (analytic_account.py:18-31)', () => {
  test('productions and BoMs are counted directly', () => {
    expect(computeProductionCount([1n, 2n, 3n])).toBe(3);
    expect(computeProductionCount([])).toBe(0);
    expect(computeBomCount([4n])).toBe(1);
  });

  test('workorders are the distinct union of the workcenter and production ones', () => {
    expect(computeWorkorderCount([1n, 2n], [2n, 3n])).toBe(3);
    expect(computeWorkorderCount([], [])).toBe(0);
  });
});
