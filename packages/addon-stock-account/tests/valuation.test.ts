import { describe, expect, test } from 'bun:test';

import {
  applyAvcoMove,
  applyWarehouseRatio,
  computeFifoValue,
  computeProductAverageCost,
  computeQuantValueShare,
  computeRemainingValue,
  consumeFifoLayers,
  fillFifoShortage,
  runAvco,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/product.py.

describe('runAvco (product.py:378-514)', () => {
  test('perpetual average: 60@15 + 140@15.5, sale 190, 70@16, sale 30', () => {
    // test_stockvaluation.py::test_average_perpetual_1
    const afterPurchase = runAvco([
      { isIn: true, isOut: false, inQuantity: 60, inValue: 900 },
      { isIn: true, isOut: false, inQuantity: 140, inValue: 2170 },
    ]);
    expect(afterPurchase).toEqual({ quantity: 200, value: 3070, averageCost: 15.35 });

    const afterSale = runAvco([{ isIn: false, isOut: true, outQuantity: 190 }], afterPurchase);
    expect(afterSale.quantity).toBe(10);
    expect(afterSale.value).toBeCloseTo(153.5, 6);
    expect(afterSale.averageCost).toBeCloseTo(15.35, 6);

    const afterSecondPurchase = runAvco(
      [{ isIn: true, isOut: false, inQuantity: 70, inValue: 1120 }],
      afterSale,
    );
    expect(afterSecondPurchase.quantity).toBe(80);
    expect(afterSecondPurchase.value).toBeCloseTo(1273.5, 6);
    expect(afterSecondPurchase.averageCost).toBeCloseTo(15.91875, 6);

    const afterSecondSale = runAvco(
      [{ isIn: false, isOut: true, outQuantity: 30 }],
      afterSecondPurchase,
    );
    expect(afterSecondSale.quantity).toBe(50);
    expect(afterSecondSale.value).toBeCloseTo(795.9375, 6);
    // The Odoo test asserts the rounded monetary value -477.56 for the sale.
    expect(afterSecondPurchase.averageCost * 30).toBeCloseTo(477.5625, 6);
  });

  test('lot AVCO: each lot keeps its own running average', () => {
    // test_lot_valuation.py::test_avco_lot_multi_in_out
    const lot1 = runAvco([
      { isIn: true, isOut: false, inQuantity: 10, inValue: 100, inLotQuantity: 10 },
      { isIn: true, isOut: false, inQuantity: 10, inValue: 200, inLotQuantity: 10 },
      { isIn: false, isOut: true, outQuantity: 5, outLotQuantity: 5 },
    ]);
    expect(lot1).toEqual({ quantity: 15, value: 225, averageCost: 15 });

    const lot2 = runAvco([
      { isIn: true, isOut: false, inQuantity: 10, inValue: 300, inLotQuantity: 10 },
      { isIn: false, isOut: true, outQuantity: 5, outLotQuantity: 5 },
      { isIn: true, isOut: false, inQuantity: 5, inValue: 50, inLotQuantity: 5 },
    ]);
    expect(lot2.quantity).toBe(10);
    expect(lot2.value).toBe(200);
    expect(lot2.averageCost).toBe(20);
  });

  test('a shared move is split by the lot quantity', () => {
    // A 10-unit receipt of 50 shared by two lots: the lot sees 5 units and 25.
    const state = applyAvcoMove(
      { quantity: 0, value: 0, averageCost: 0 },
      { isIn: true, isOut: false, inQuantity: 10, inValue: 50, inLotQuantity: 5 },
    );
    expect(state).toEqual({ quantity: 5, value: 25, averageCost: 5 });
  });

  test('incoming after negative stock restarts the average (vacuum fill)', () => {
    // test_lot_valuation.py::test_lot_average_vacuum: a delivery before any
    // receipt leaves negative stock, then the receipt restarts the average.
    const oversold = runAvco([{ isIn: false, isOut: true, outQuantity: 5 }], {
      quantity: 0,
      value: 0,
      averageCost: 10,
    });
    expect(oversold).toEqual({ quantity: -5, value: -50, averageCost: 10 });

    const filled = runAvco([{ isIn: true, isOut: false, inQuantity: 10, inValue: 70 }], oversold);
    expect(filled.quantity).toBe(5);
    expect(filled.value).toBe(35);
    expect(filled.averageCost).toBe(7);
  });
});

describe('computeFifoValue (product.py:632-669)', () => {
  test('consume oldest layers first', () => {
    // test_stockvaluation.py::test_fifo_perpetual_1: after 10@10 and 10@8,
    // a sale of 3 is valued 30.
    expect(
      computeFifoValue({
        quantity: 3,
        stack: [
          { quantity: 10, value: 100 },
          { quantity: 10, value: 80 },
        ],
        standardPrice: 0,
      }),
    ).toBe(30);
  });

  test('extrapolate with the last known unit price when the stack is short', () => {
    // test_stockvaluation.py::test_fifo_perpetual_1: only 10@8 is on hand and
    // a sale of 20 is valued 10*8 + 10*8 = 160.
    expect(
      computeFifoValue({
        quantity: 20,
        stack: [{ quantity: 10, value: 80 }],
        standardPrice: 999,
      }),
    ).toBe(160);
  });

  test('fall back to the standard price without any layer', () => {
    expect(computeFifoValue({ quantity: 4, stack: [], standardPrice: 2.5 })).toBe(10);
  });

  test('a non-positive quantity is worth quantity * standard price', () => {
    expect(
      computeFifoValue({
        quantity: -3,
        stack: [{ quantity: 10, value: 100 }],
        standardPrice: 5,
      }),
    ).toBe(-15);
  });

  test('honor the remaining quantity on the oldest layer', () => {
    // _get_fifo_stack returns the partially consumed quantity of the bottom
    // layer; it is valued at that layer's unit price.
    expect(
      computeFifoValue({
        quantity: 4,
        stack: [{ quantity: 10, value: 100 }],
        standardPrice: 0,
        quantityOnFirstMove: 4,
      }),
    ).toBe(40);
  });
});

describe('consumeFifoLayers (product.py:580-605)', () => {
  const stack = [
    { quantity: 68, value: 1020 },
    { quantity: 140, value: 2170 },
  ];

  test('consume 94: 68@15 + 26@15.5', () => {
    // test_stockvaluation.py::test_fifo_perpetual_2: move3.value == -1423.
    const result = consumeFifoLayers(stack, 94, 0);
    expect(result.consumedValue).toBe(1423);
    expect(result.shortageQuantity).toBe(0);
    expect(result.stack).toEqual([{ quantity: 114, value: 1767 }]);
  });

  test('consume 116 across three layers', () => {
    // test_fifo_perpetual_2: after 40@16 and 78@16.5, move6.value == -1799.
    const afterFirst = consumeFifoLayers(stack, 94, 0).stack;
    const result = consumeFifoLayers(
      [...afterFirst, { quantity: 40, value: 640 }, { quantity: 78, value: 1287 }],
      116,
      0,
    );
    expect(result.consumedValue).toBe(1799);
    expect(result.stack).toEqual([
      { quantity: 38, value: 608 },
      { quantity: 78, value: 1287 },
    ]);
  });

  test('keep the unit price when layers run out', () => {
    // test_stockvaluation.py::test_fifo_perpetual_1: the oversold part is
    // valued at the last FIFO cost.
    const result = consumeFifoLayers([], 5, 20, 7n);
    expect(result.consumedValue).toBe(100);
    expect(result.shortageQuantity).toBe(5);
    expect(result.stack).toEqual([{ quantity: -5, value: -100, outMoveId: 7n }]);
  });
});

describe('fillFifoShortage (product.py:566-579)', () => {
  test('an incoming move re-costs the oversold out move', () => {
    const oversold = consumeFifoLayers([], 5, 20, 7n);
    const filled = fillFifoShortage({
      stack: oversold.stack,
      incomingQuantity: 10,
      unitPrice: 15,
    });
    // The out layer was worth -100 (unit 20); at unit 15 it is worth -75.
    expect(filled.adjustments).toEqual([{ outMoveId: 7n, delta: 25 }]);
    expect(filled.stack).toEqual([{ quantity: 5, value: 75 }]);
  });

  test('a partial fill keeps the rest of the negative layer', () => {
    const filled = fillFifoShortage({
      stack: [{ quantity: -5, value: -100, outMoveId: 7n }],
      incomingQuantity: 2,
      unitPrice: 15,
    });
    expect(filled.adjustments).toEqual([{ outMoveId: 7n, delta: 10 }]);
    expect(filled.stack).toEqual([{ quantity: -3, value: -45, outMoveId: 7n }]);
  });
});

describe('product valuation helpers', () => {
  test('computeProductAverageCost uses total value over quantity (product.py:170-176)', () => {
    // test_lot_valuation.py::test_avco_lot_multi_in_out: 425 / 25.
    expect(
      computeProductAverageCost({ totalValue: 425, qtyAvailable: 25, standardPrice: 10 }),
    ).toBe(17);
    expect(computeProductAverageCost({ totalValue: 0, qtyAvailable: 0, standardPrice: 10 })).toBe(
      10,
    );
  });

  test('applyWarehouseRatio scales by the warehouse share (product.py:124-128,165-168)', () => {
    expect(
      applyWarehouseRatio({ totalValue: 100, qtyAvailable: 4, wholeCompanyQtyAvailable: 8 }),
    ).toBe(50);
    expect(
      applyWarehouseRatio({ totalValue: 100, qtyAvailable: 4, wholeCompanyQtyAvailable: 0 }),
    ).toBe(100);
  });

  test('computeRemainingValue (stock_move.py:164-175)', () => {
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'fifo',
        remainingQty: 10,
        quantity: 20,
        value: 100,
        standardPrice: 3,
      }),
    ).toBe(50);
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'average',
        remainingQty: 10,
        quantity: 20,
        value: 100,
        standardPrice: 3,
      }),
    ).toBe(30);
    expect(
      computeRemainingValue({
        isIn: false,
        costMethod: 'fifo',
        remainingQty: 10,
        quantity: 20,
        value: 100,
        standardPrice: 3,
      }),
    ).toBe(0);
    expect(
      computeRemainingValue({
        isIn: true,
        costMethod: 'fifo',
        remainingQty: 1,
        quantity: 0,
        value: 100,
        standardPrice: 3,
      }),
    ).toBe(0);
  });

  test('computeQuantValueShare pro-rates by quantity (stock_quant.py:48-65)', () => {
    // test_lot_valuation.py::test_lot_normal_1: quant 3 of 15 total value 15.
    expect(computeQuantValueShare({ quantity: 3, totalValue: 15, totalQuantity: 3 })).toBe(15);
    expect(computeQuantValueShare({ quantity: 2, totalValue: 100, totalQuantity: 10 })).toBe(20);
    expect(computeQuantValueShare({ quantity: 2, totalValue: 100, totalQuantity: 0 })).toBe(0);
  });
});
