import { describe, expect, test } from 'bun:test';

import {
  computeAvailableQuantity,
  computeInventoryQuantityAutoApply,
  computeInventoryQuantitySet,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_quant.py.

describe('computeAvailableQuantity (stock_quant.py:120-125)', () => {
  test('on-hand minus reserved', () => {
    expect(computeAvailableQuantity({ quantity: 10, reservedQuantity: 4 })).toBe(6);
  });

  test('an over-reserved quant is negative, not clamped', () => {
    expect(computeAvailableQuantity({ quantity: 2, reservedQuantity: 5 })).toBe(-3);
  });

  test('no reservation keeps the on-hand quantity', () => {
    expect(computeAvailableQuantity({ quantity: 7.5, reservedQuantity: 0 })).toBe(7.5);
  });

  test('fully reserved stock is zero available', () => {
    // test_packing.py:1311 asserts a packed quant has 0 available.
    expect(computeAvailableQuantity({ quantity: 0.4, reservedQuantity: 0.4 })).toBe(0);
  });
});

describe('computeInventoryQuantitySet (stock_quant.py:225-229)', () => {
  test('the compute always sets the flag', () => {
    // test_inventory.py:303-312: the compute sets True; an explicit write can
    // then set it back to False (that inverse is out of scope).
    expect(computeInventoryQuantitySet()).toBe(true);
  });
});

describe('computeInventoryQuantityAutoApply (stock_quant.py:243-248)', () => {
  test('the auto-apply quantity is the on-hand quantity', () => {
    expect(computeInventoryQuantityAutoApply(42)).toBe(42);
    // test_quant_inventory_mode.py:237-239 writes 75 in report mode.
    expect(computeInventoryQuantityAutoApply(75)).toBe(75);
    // test_quant.py:1470-1490 applies 10 on a quant without a lot.
    expect(computeInventoryQuantityAutoApply(10)).toBe(10);
  });

  test('zero, negative and fractional quantities pass through unchanged', () => {
    expect(computeInventoryQuantityAutoApply(0)).toBe(0);
    expect(computeInventoryQuantityAutoApply(-3.5)).toBe(-3.5);
    expect(computeInventoryQuantityAutoApply(0.25)).toBe(0.25);
  });
});
