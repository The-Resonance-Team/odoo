import { describe, expect, test } from 'bun:test';

import { computeRemainingValue } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.

describe('computeRemainingValue (stock_move.py:164-174)', () => {
  test('an outgoing move keeps no remaining value', () => {
    expect(
      computeRemainingValue({
        isIn: false,
        costMethod: 'fifo',
        remainingQty: 2,
        quantity: 2,
        value: -30,
        standardPrice: 15,
      }),
    ).toBe(0);
  });

  test('FIFO prorates the move value by the remaining quantity', () => {
    // test_stockvaluation.py:2976: quantity 10, remaining 8, value 150 -> 120.
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'fifo',
        remainingQty: 8,
        quantity: 10,
        value: 150,
        standardPrice: 15,
      }),
    ).toBe(120);
  });

  test('FIFO with no remaining quantity keeps zero', () => {
    // test_stockvaluation.py:2977: quantity 2, remaining 0, value -30 -> 0.
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'fifo',
        remainingQty: 0,
        quantity: 2,
        value: -30,
        standardPrice: 15,
      }),
    ).toBe(0);
  });

  test('a zero move quantity gives a zero FIFO ratio', () => {
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'fifo',
        remainingQty: 2,
        quantity: 0,
        value: 150,
        standardPrice: 15,
      }),
    ).toBe(0);
  });

  test('AVCO and standard use the standard price', () => {
    // test_change_cost_method_1 (test_stockvaluation.py:1782-1812): AVCO
    // standard price 12.5.
    const base = {
      isIn: true,
      remainingQty: 8,
      quantity: 10,
      value: 150,
      standardPrice: 12.5,
    };
    expect(computeRemainingValue({ ...base, costMethod: 'average' })).toBe(100);
    expect(computeRemainingValue({ ...base, costMethod: 'standard' })).toBe(100);
  });
});
