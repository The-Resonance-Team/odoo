import { describe, expect, test } from 'bun:test';

import {
  computeLotStandardPrice,
  computeStandardPriceChange,
  computeStandardPriceUpdate,
  replayAverageCost,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/product.py.

describe('replayAverageCost (product.py:378-515)', () => {
  test('the AVCO perpetual scenario from test_average_perpetual_1', () => {
    // test_stockvaluation.py:937-1063:
    //   60 @ 15 = 900
    //  140 @ 15.50 = 2170
    //  190 out -> -2916.5
    //   70 @ 16 = 1120
    //   30 out -> -477.56 (rounded), 50 left worth 795.9375
    //   50 out -> -795.94, nothing left.
    const replay = replayAverageCost({ quantity: 0, averageCost: 0, value: 0 }, [
      { isIn: true, isOut: false, valuedQty: 60, value: 900 },
      { isIn: true, isOut: false, valuedQty: 140, value: 2170 },
      { isIn: false, isOut: true, valuedQty: 190, value: 0 },
      { isIn: true, isOut: false, valuedQty: 70, value: 1120 },
      { isIn: false, isOut: true, valuedQty: 30, value: 0 },
      { isIn: false, isOut: true, valuedQty: 50, value: 0 },
    ]);
    expect(replay.steps[0]).toEqual({ quantity: 60, averageCost: 15, value: 900 });
    expect(replay.steps[1].averageCost).toBe(3070 / 200);
    expect(replay.steps[2].value).toBe(153.5);
    expect(replay.steps[2].quantity).toBe(10);
    expect(replay.value).toBe(0);
    expect(replay.quantity).toBe(0);
  });

  test('an incoming move into negative stock takes the incoming unit cost', () => {
    // test_average_cost_in_negative_quantity (test_stockvaluation.py:3402-3428):
    // -10 @ 10, then 5 @ 15 and 5 @ 20 leave the standard price at 20.
    const replay = replayAverageCost({ quantity: -10, averageCost: 10, value: -100 }, [
      { isIn: true, isOut: false, valuedQty: 5, value: 75 },
      { isIn: true, isOut: false, valuedQty: 5, value: 100 },
    ]);
    expect(replay.steps[0]).toEqual({ quantity: -5, averageCost: 15, value: -75 });
    expect(replay.steps[1]).toEqual({ quantity: 0, averageCost: 20, value: 0 });
  });

  test('an incoming move into positive stock averages the value', () => {
    // test_avco_adjusted_valuation_updates_unit_cost_correctly
    // (test_stockvaluation.py:3451-3472): 100 units worth 2000 -> cost 20.
    const replay = replayAverageCost({ quantity: 100, averageCost: 10, value: 1000 }, [
      { isIn: true, isOut: false, valuedQty: 0, value: 1000 },
    ]);
    expect(replay.averageCost).toBe(20);
    expect(replay.value).toBe(2000);
  });

  test('no moves keeps the opening state', () => {
    expect(replayAverageCost({ quantity: 3, averageCost: 4, value: 12 }, [])).toEqual({
      steps: [],
      quantity: 3,
      averageCost: 4,
      value: 12,
    });
  });
});

describe('computeStandardPriceUpdate (product.py:732-760)', () => {
  test('FIFO takes total value per available quantity', () => {
    // test_fifo_standard_price_upate_1 (test_stockvaluation.py:841-847):
    // 3 @ 17 + 1 @ 23 = 74 over 4 -> 18.5.
    expect(
      computeStandardPriceUpdate({
        costMethod: 'fifo',
        qtyAvailable: 4,
        digits: 2,
        totalValue: 74,
        lastInPrice: 23,
      }),
    ).toBe(18.5);
  });

  test('FIFO out of stock takes the last incoming price', () => {
    // test_fifo_standard_price_upate_1: after selling 3, 1 unit at 23.
    expect(
      computeStandardPriceUpdate({
        costMethod: 'fifo',
        qtyAvailable: 0,
        digits: 2,
        totalValue: 0,
        lastInPrice: 23,
      }),
    ).toBe(23);
  });

  test('standard products are left alone', () => {
    expect(
      computeStandardPriceUpdate({
        costMethod: 'standard',
        qtyAvailable: 4,
        digits: 2,
        totalValue: 74,
      }),
    ).toBeUndefined();
  });

  test('AVCO takes the replayed average cost', () => {
    // test_change_cost_method_1 (test_stockvaluation.py:1782-1812): 12.5.
    expect(
      computeStandardPriceUpdate({
        costMethod: 'average',
        qtyAvailable: 19,
        digits: 2,
        totalValue: 237.5,
        avcoAverageCost: 12.5,
      }),
    ).toBe(12.5);
  });
});

describe('computeLotStandardPrice (product.py:732-760)', () => {
  test('a lot-valuated non-standard product takes its average cost', () => {
    // test_avco_adjusted_valuation_updates_unit_cost_correctly: 2000 / 100.
    expect(computeLotStandardPrice({ lotValuated: true, costMethod: 'average', avgCost: 20 })).toBe(
      20,
    );
  });

  test('standard products and non-lot products are left alone', () => {
    expect(
      computeLotStandardPrice({ lotValuated: true, costMethod: 'standard', avgCost: 20 }),
    ).toBeUndefined();
    expect(
      computeLotStandardPrice({ lotValuated: false, costMethod: 'average', avgCost: 20 }),
    ).toBeUndefined();
  });
});

describe('computeStandardPriceChange (product.py:208-240)', () => {
  const base = {
    isStorable: true,
    costMethod: 'average' as const,
    oldPrice: 10,
    newPrice: 12,
    quantity: 5,
  };

  test('a cost update records the old and new total values', () => {
    expect(computeStandardPriceChange(base)).toEqual({
      quantity: 5,
      oldCost: 10,
      newCost: 12,
      oldValue: 50,
      newValue: 60,
      value: 12,
    });
  });

  test('FIFO and non-storable products are skipped', () => {
    expect(computeStandardPriceChange({ ...base, costMethod: 'fifo' })).toBeNull();
    expect(computeStandardPriceChange({ ...base, isStorable: false })).toBeNull();
  });

  test('an unchanged price is skipped', () => {
    expect(computeStandardPriceChange({ ...base, newPrice: 10 })).toBeNull();
  });

  test('an unknown old price counts as zero', () => {
    expect(computeStandardPriceChange({ ...base, oldPrice: undefined })).toEqual({
      quantity: 5,
      oldCost: undefined,
      newCost: 12,
      oldValue: 0,
      newValue: 60,
      value: 12,
    });
  });
});
