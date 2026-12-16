import { describe, expect, test } from 'bun:test';

import type { CalPriceInput } from '../index';
import { computeCalPrice } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_account/models/mrp_production.py:91-127.
// Odoo cases: test_mrp_account.py:394-403 (operation cost and byproduct shares)
// and test_mrp_account.py:454-461 (byproduct price from cost share).

const base: CalPriceInput = {
  consumedMovesValue: 550,
  workCenterCost: 321.25,
  extraCost: 0,
  finishedMoves: [{ costMethod: 'fifo', standardPrice: 1000, quantity: 1 }],
  byproductMoves: [
    { costShare: 1, costMethod: 'fifo', standardPrice: 30, quantity: 8 },
    { costShare: 12, costMethod: 'fifo', standardPrice: 30, quantity: 12 },
  ],
};

describe('computeCalPrice (mrp_production.py:91-127)', () => {
  test('the finished price is the total cost minus the byproduct shares', () => {
    // total = 550 + 321.25 = 871.25; shares 13% -> 871.25 * 0.87 = 757.9875.
    const result = computeCalPrice(base);
    expect(result.finishedPriceUnit).toBeCloseTo(757.9875, 10);
    // 871.25 * 1% / 8 and 871.25 * 12% / 12.
    expect(result.byproductPriceUnits[0]).toBeCloseTo(1.0890625, 10);
    expect(result.byproductPriceUnits[1]).toBeCloseTo(8.7125, 10);
  });

  test('the extra cost is per finished unit', () => {
    // 100 consumed + 5 * 10 extra = 150 over 10 units = 15 per unit.
    const result = computeCalPrice({
      consumedMovesValue: 100,
      workCenterCost: 0,
      extraCost: 5,
      finishedMoves: [{ costMethod: 'average', standardPrice: 0, quantity: 10 }],
      byproductMoves: [],
    });
    expect(result.finishedPriceUnit).toBe(15);
  });

  test('a standard finished product keeps its standard price', () => {
    const result = computeCalPrice({
      ...base,
      finishedMoves: [{ costMethod: 'standard', standardPrice: 42, quantity: 1 }],
    });
    expect(result.finishedPriceUnit).toBe(42);
  });

  test('a standard byproduct keeps its standard price', () => {
    const result = computeCalPrice({
      ...base,
      byproductMoves: [{ costShare: 10, costMethod: 'standard', standardPrice: 30, quantity: 1 }],
    });
    expect(result.byproductPriceUnits).toEqual([30]);
  });

  test('a byproduct share that is zero at two digits is not priced', () => {
    // 0.004 is zero at 2 digits: the price is left untouched, but the share is
    // still deducted from the finished product (1 - 0.00004 rounds to 1).
    const result = computeCalPrice({
      consumedMovesValue: 100,
      workCenterCost: 0,
      extraCost: 0,
      finishedMoves: [{ costMethod: 'fifo', standardPrice: 0, quantity: 1 }],
      byproductMoves: [{ costShare: 0.004, costMethod: 'fifo', standardPrice: 30, quantity: 1 }],
    });
    expect(result.byproductPriceUnits).toEqual([null]);
    expect(result.finishedPriceUnit).toBeCloseTo(100, 10);
  });

  test('a byproduct with no quantity is priced at zero', () => {
    const result = computeCalPrice({
      ...base,
      byproductMoves: [{ costShare: 10, costMethod: 'fifo', standardPrice: 30, quantity: 0 }],
    });
    expect(result.byproductPriceUnits).toEqual([0]);
  });

  test('no finished move means no pricing at all', () => {
    expect(computeCalPrice({ ...base, finishedMoves: [] })).toEqual({
      finishedPriceUnit: null,
      byproductPriceUnits: [],
    });
  });
});
