import { describe, expect, test } from 'bun:test';

import { SPLIT_METHODS, SPLIT_METHOD_VALUES, isSplitMethod } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// SPLIT_METHOD at lines 10-16.

describe('SPLIT_METHOD (:10-16)', () => {
  test('the selection keeps the source order and labels', () => {
    expect(SPLIT_METHODS).toEqual([
      { value: 'equal', label: 'Equal' },
      { value: 'by_quantity', label: 'By Quantity' },
      { value: 'by_current_cost_price', label: 'By Current Cost' },
      { value: 'by_weight', label: 'By Weight' },
      { value: 'by_volume', label: 'By Volume' },
    ]);
    expect(SPLIT_METHOD_VALUES).toEqual([
      'equal',
      'by_quantity',
      'by_current_cost_price',
      'by_weight',
      'by_volume',
    ]);
  });

  test('isSplitMethod narrows known keys only', () => {
    expect(isSplitMethod('by_weight')).toBe(true);
    expect(isSplitMethod('equal')).toBe(true);
    expect(isSplitMethod('by_price')).toBe(false);
    expect(isSplitMethod('')).toBe(false);
  });
});
