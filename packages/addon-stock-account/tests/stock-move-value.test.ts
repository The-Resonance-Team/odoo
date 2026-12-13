import { describe, expect, test } from 'bun:test';

import { computeRemainingValue, computeValuedQty } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.

describe('computeRemainingValue (stock_move.py:163-173)', () => {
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

describe('computeValuedQty (stock_move.py:661-675)', () => {
  const base = {
    state: 'done' as const,
    isIn: false,
    isInNow: false,
    isOut: false,
    isOutNow: false,
    isDropship: false,
    inLineQuantity: 10,
    outLineQuantity: 4,
    dropshipQuantity: 7,
  };

  test('a done incoming move values its incoming lines', () => {
    expect(computeValuedQty({ ...base, isIn: true })).toBe(10);
  });

  test('a done outgoing move values its outgoing lines', () => {
    expect(computeValuedQty({ ...base, isOut: true })).toBe(4);
  });

  test('a signed outgoing quantity is negative', () => {
    // _get_valued_qty(signed=True) keeps value/qty ratios positive.
    expect(computeValuedQty({ ...base, isOut: true, signed: true })).toBe(-4);
  });

  test('a non-done move recomputes its direction from the lines', () => {
    expect(computeValuedQty({ ...base, state: 'assigned', isInNow: true })).toBe(10);
    expect(computeValuedQty({ ...base, state: 'assigned', isOutNow: true })).toBe(4);
  });

  test('a dropship values its converted quantity', () => {
    expect(computeValuedQty({ ...base, isDropship: true })).toBe(7);
  });

  test('any other move values nothing', () => {
    expect(computeValuedQty({ ...base, state: 'draft' })).toBe(0);
  });
});
