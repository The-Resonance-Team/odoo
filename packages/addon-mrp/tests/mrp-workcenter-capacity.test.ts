import { describe, expect, test } from 'bun:test';

import { computeCapacityUomId, isCapacityNonNegative } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workcenter.py:647-660.
// _get_capacity is ported once as getWorkcenterCapacity and tested in
// mrp-workcenter.test.ts.

describe('capacity constraints', () => {
  // _positive_capacity, mrp_workcenter.py:647-650.
  test('capacity is non-negative', () => {
    expect(isCapacityNonNegative(0)).toBe(true);
    expect(isCapacityNonNegative(1)).toBe(true);
    expect(isCapacityNonNegative(-1)).toBe(false);
  });

  // _compute_uom_id, mrp_workcenter.py:656-660.
  test('the product unit wins over the default unit', () => {
    expect(computeCapacityUomId(5n, 1n)).toBe(5n);
    expect(computeCapacityUomId(null, 1n)).toBe(1n);
  });
});
