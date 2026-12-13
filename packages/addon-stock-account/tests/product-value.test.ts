import { describe, expect, test } from 'bun:test';

import {
  computeFifoValueFromStack,
  computeLotValuated,
  computeProductAvgCost,
  computeProductValueRatio,
  getFifoValue,
  runStandard,
} from '../index';
import { computeProductValueAdjustment, computeProductValuePriceUnit } from '../product-value';

// Odoo 20 source: odoo-old/addons/stock_account/models/product.py.

describe('computeLotValuated (product.py:30-34)', () => {
  test('lot and serial tracking keep the flag', () => {
    expect(computeLotValuated({ tracking: 'lot', current: true })).toBe(true);
    expect(computeLotValuated({ tracking: 'serial', current: true })).toBe(true);
  });

  test('any other tracking forces the flag to false', () => {
    expect(computeLotValuated({ tracking: 'none', current: true })).toBe(false);
    expect(computeLotValuated({ tracking: false, current: true })).toBe(false);
  });
});

describe('computeProductAvgCost (product.py:99-184)', () => {
  test('the average cost is total value per available quantity', () => {
    // test_change_cost_method_2 (test_stockvaluation.py:1813-1843):
    // 240 / 19 = 12.6315789...
    expect(computeProductAvgCost({ totalValue: 240, qtyAvailable: 19, standardPrice: 10 })).toBe(
      240 / 19,
    );
  });

  test('no quantity falls back to the standard price', () => {
    expect(computeProductAvgCost({ totalValue: 240, qtyAvailable: 0, standardPrice: 10 })).toBe(10);
  });
});

describe('computeProductValueRatio (product.py:99-184)', () => {
  test('a warehouse-scoped quantity is prorated against the whole company', () => {
    expect(computeProductValueRatio({ qtyAvailable: 5, wholeCompanyQty: 20 })).toBe(0.25);
  });

  test('a zero whole-company quantity is handled before the ratio', () => {
    expect(() => computeProductValueRatio({ qtyAvailable: 5, wholeCompanyQty: 0 })).toThrow(
      'whole-company quantity is zero',
    );
  });
});

describe('runStandard (product.py:342-377)', () => {
  test('the value is the available quantity at the standard price', () => {
    // test_standard_perpetual_1 (test_stockvaluation.py:1710-1732): 1 unit
    // at 10 is worth 10.
    const valuation = runStandard([{ id: 1n, qtyAvailable: 1, standardPrice: 10 }]);
    expect(valuation.stdPrices.get(1n)).toBe(10);
    expect(valuation.values.get(1n)).toBe(10);
  });

  test('several products keep their own price and value', () => {
    const valuation = runStandard([
      { id: 1n, qtyAvailable: 2, standardPrice: 5 },
      { id: 2n, qtyAvailable: -3, standardPrice: 7 },
    ]);
    expect(valuation.values.get(1n)).toBe(10);
    expect(valuation.values.get(2n)).toBe(-21);
  });
});

describe('computeFifoValueFromStack (product.py:516-560)', () => {
  const stack = [
    { fullQty: 10, valuedQty: 10, value: 100, quantity: 10 },
    { fullQty: 10, valuedQty: 10, value: 80, quantity: 10 },
  ];

  test('a positive on-hand sums the stack layers', () => {
    // test_fifo_perpetual_1 (test_stockvaluation.py:92-194): 10@10 + 10@8,
    // 3 sold at the first layer: 150 left over 17 units.
    const result = computeFifoValueFromStack({
      qtyAvailable: 17,
      standardPrice: 8,
      stack,
      qtyOnFirstMove: 7,
      lotValuated: false,
      digits: 2,
    });
    expect(result.value).toBe(150);
    expect(result.standardPrice).toBe(150 / 17);
  });

  test('a negative on-hand is valued at the last incoming price', () => {
    const result = computeFifoValueFromStack({
      qtyAvailable: -10,
      standardPrice: 8,
      stack: [],
      qtyOnFirstMove: 0,
      lotValuated: false,
      lastInPrice: 12,
      digits: 2,
    });
    expect(result.standardPrice).toBe(12);
    expect(result.value).toBe(-120);
  });

  test('a negative on-hand without a last incoming price keeps the standard', () => {
    const result = computeFifoValueFromStack({
      qtyAvailable: -10,
      standardPrice: 8,
      stack: [],
      qtyOnFirstMove: 0,
      lotValuated: false,
      digits: 2,
    });
    expect(result.standardPrice).toBe(8);
    expect(result.value).toBe(-80);
  });

  test('a lot-valued layer is prorated by its lot share', () => {
    const result = computeFifoValueFromStack({
      qtyAvailable: 5,
      standardPrice: 10,
      stack: [{ fullQty: 10, valuedQty: 5, value: 100, quantity: 10 }],
      qtyOnFirstMove: 0,
      lotValuated: true,
      digits: 2,
    });
    expect(result.value).toBe(50);
    expect(result.standardPrice).toBe(10);
  });

  test('a zero quantity keeps the standard price', () => {
    const result = computeFifoValueFromStack({
      qtyAvailable: 0,
      standardPrice: 8,
      stack: [],
      qtyOnFirstMove: 0,
      lotValuated: false,
      digits: 2,
    });
    expect(result).toEqual({ standardPrice: 8, value: 0 });
  });
});

describe('getFifoValue (product.py:632-669)', () => {
  const stack = [
    { fullQty: 10, valuedQty: 10, value: 100, quantity: 10 },
    { fullQty: 10, valuedQty: 10, value: 80, quantity: 10 },
  ];

  test('the quantity consumes the stack bottom-up', () => {
    expect(
      getFifoValue({
        quantity: 15,
        stack,
        standardPrice: 8,
        qtyOnFirstMove: 0,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(140);
  });

  test('quantity beyond the stack is extrapolated at the last move price', () => {
    expect(
      getFifoValue({
        quantity: 25,
        stack,
        standardPrice: 8,
        qtyOnFirstMove: 0,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(220);
  });

  test('a non-positive quantity is valued at the standard price', () => {
    expect(
      getFifoValue({
        quantity: 0,
        stack,
        standardPrice: 8,
        qtyOnFirstMove: 0,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(0);
    expect(
      getFifoValue({
        quantity: -2,
        stack,
        standardPrice: 8,
        qtyOnFirstMove: 0,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(-16);
  });

  test('the first layer is prorated by its remaining quantity', () => {
    expect(
      getFifoValue({
        quantity: 5,
        stack,
        standardPrice: 8,
        qtyOnFirstMove: 5,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(50);
  });

  test('an empty stack falls back to the standard price', () => {
    expect(
      getFifoValue({
        quantity: 3,
        stack: [],
        standardPrice: 8,
        qtyOnFirstMove: 0,
        lotValuated: false,
        digits: 2,
      }),
    ).toBe(24);
  });
});

// Odoo 20 source: odoo-old/addons/stock_account/models/product_value.py.

describe('computeProductValuePriceUnit (product_value.py:60-70)', () => {
  test('a move detail is its value over its quantity', () => {
    expect(computeProductValuePriceUnit({ hasMove: true, moveQuantity: 4, moveValue: 100 })).toBe(
      25,
    );
  });

  test('no move or a zero quantity has no detail', () => {
    // test_stockvaluation.py::test_product_value_details_computation_with_move_zero_quantity
    expect(
      computeProductValuePriceUnit({ hasMove: false, moveQuantity: 4, moveValue: 100 }),
    ).toBeNull();
    expect(
      computeProductValuePriceUnit({ hasMove: true, moveQuantity: 0, moveValue: 100 }),
    ).toBeNull();
  });
});

describe('computeProductValueAdjustment (product_value.py:82-89)', () => {
  test('a move-backed row adjusts by the value difference', () => {
    expect(
      computeProductValueAdjustment({
        hasMove: true,
        oldValue: 100,
        newValue: 140,
        oldCost: 10,
        newCost: 14,
        quantity: 10,
      }),
    ).toBe(40);
  });

  test('a cost row adjusts by the unit-cost difference times quantity', () => {
    // test_lot_valuation.py::test_change_lot_cost: 3 units, 5 -> 10.
    expect(
      computeProductValueAdjustment({
        hasMove: false,
        oldValue: 0,
        newValue: 0,
        oldCost: 5,
        newCost: 10,
        quantity: 3,
      }),
    ).toBe(15);
  });
});
