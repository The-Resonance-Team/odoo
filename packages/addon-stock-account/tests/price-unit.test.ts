import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computePriceUnit,
  computePriceUnitDelivery,
  computePriceUnitDropshipped,
  computeValueFromPreviousCompany,
  computeValueFromReturns,
  computeValueFromStdPrice,
  type PriceUnitMove,
} from '../price-unit';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const digits = 2;

function inMove(overrides: Partial<PriceUnitMove> = {}): PriceUnitMove {
  return {
    productId: 1n,
    value: 100,
    isStorable: true,
    isOut: false,
    quantity: 10,
    uom: unit,
    productUom: unit,
    valuedQtySigned: 10,
    valuedQty: 10,
    ...overrides,
  };
}

describe('computePriceUnit (stock_move.py:401-425)', () => {
  test('a receipt is valued at its unit cost', () => {
    // test_stockvaluation.py::test_fifo_perpetual_1: move1._get_price_unit() == 10.
    expect(computePriceUnit({ moves: [inMove()] })).toBe(10);
  });

  test('an out move keeps a positive unit price from signed quantities', () => {
    expect(
      computePriceUnit({
        moves: [inMove({ isOut: true, value: -75, valuedQtySigned: -5, valuedQty: 5 })],
      }),
    ).toBe(15);
  });

  test('includeConsigned divides by the full moved quantity', () => {
    // Out move of 10, 4 of them consigned: valued qty is 6, value -60.
    const move = inMove({
      isOut: true,
      quantity: 10,
      value: -60,
      valuedQtySigned: -6,
      valuedQty: 6,
    });
    expect(computePriceUnit({ moves: [move] })).toBe(10);
    expect(computePriceUnit({ moves: [move], includeConsigned: true, digits })).toBe(6);
  });

  test('includeConsumable values consumables at their own value', () => {
    const moves = [
      inMove({ value: -100, valuedQtySigned: -5, valuedQty: 5, quantity: 5 }),
      inMove({
        isStorable: false,
        value: 0,
        consumableValue: 40,
        valuedQtySigned: 4,
        valuedQty: 4,
        quantity: 4,
      }),
    ];
    expect(computePriceUnit({ moves, includeConsumable: true, digits })).toBeCloseTo(140 / 9, 10);
  });

  test('a kit uses the finished product standard price', () => {
    const moves = [inMove(), inMove({ productId: 2n })];
    expect(computePriceUnit({ moves, product: { standardPrice: 7 } })).toBe(7);
    expect(() => computePriceUnit({ moves })).toThrow('Product should be passed');
  });

  test('no valued quantity gives zero', () => {
    expect(computePriceUnit({ moves: [inMove({ valuedQtySigned: 0, value: 0 })] })).toBe(0);
  });
});

describe('computePriceUnitDropshipped (stock_move.py:955-959)', () => {
  test('total value over total quantity', () => {
    expect(
      computePriceUnitDropshipped([
        { value: 200, valuedQty: 10 },
        { value: 50, valuedQty: 5 },
      ]),
    ).toBeCloseTo(250 / 15, 10);
  });

  test('empty moves give zero', () => {
    expect(computePriceUnitDropshipped([])).toBe(0);
  });
});

describe('computePriceUnitDelivery (stock_move.py:935-953)', () => {
  const dropship = {
    ...inMove({ value: 200, valuedQty: 10, valuedQtySigned: 10, quantity: 10 }),
    isDropshipped: true,
    isIn: false,
    originReturned: false,
    toRefund: false,
  };
  const regular = {
    ...inMove({ isOut: true, value: -150, valuedQty: 10, valuedQtySigned: -10 }),
    isDropshipped: false,
    isIn: false,
    originReturned: false,
    toRefund: false,
  };
  const returned = {
    ...inMove({ value: 30, valuedQty: 2, valuedQtySigned: 2, quantity: 2 }),
    isDropshipped: false,
    isIn: true,
    originReturned: true,
    toRefund: true,
  };

  test('weight the dropshipped and regular moves, net of returns', () => {
    // test_stockvaluation.py::test_return_delivery_1 exercises this mix.
    const result = computePriceUnitDelivery({ moves: [dropship, regular, returned] });
    expect(result).toBeCloseTo((10 * 20 + (10 * 15 - 2 * 15)) / 18, 10);
  });

  test('no dropship move reduces to the returned-net delivery price', () => {
    expect(computePriceUnitDelivery({ moves: [regular, returned] })).toBeCloseTo(15, 10);
  });
});

describe('computeValueFromStdPrice (stock_move.py:713-729)', () => {
  const base = {
    productStandardPrice: 3,
    lotValuated: false,
    lotCount: 0,
    costMethod: 'standard' as const,
    valuedQty: 10,
    moveValue: 100,
  };

  test('quantity at the product standard price', () => {
    expect(computeValueFromStdPrice({ ...base, quantity: 5 })).toBe(15);
  });

  test('a forced price wins over the product price', () => {
    expect(computeValueFromStdPrice({ ...base, quantity: 5, standardPrice: 4 })).toBe(20);
  });

  test('a single lot uses the lot price', () => {
    // test_lot_valuation.py::test_in_move_lot_valuated_standard_price.
    expect(
      computeValueFromStdPrice({
        ...base,
        quantity: 5,
        lotValuated: true,
        lotCount: 1,
        lotStandardPrice: 7,
      }),
    ).toBe(35);
  });

  test('a zero-price FIFO move falls back to its own unit value', () => {
    // test_stockvaluation.py::test_fifo_standard_price_upate_*.
    expect(
      computeValueFromStdPrice({
        ...base,
        quantity: 5,
        productStandardPrice: 0,
        costMethod: 'fifo',
      }),
    ).toBe(50);
  });
});

describe('computeValueFromReturns (stock_move.py:702-711)', () => {
  test('a return of an out move is prorated on the origin value', () => {
    expect(
      computeValueFromReturns({
        quantity: 2,
        originIsOut: true,
        originValuedQty: 10,
        originValue: 100,
      }),
    ).toBe(20);
  });

  test('an origin that is not an out move has no return value', () => {
    expect(
      computeValueFromReturns({
        quantity: 2,
        originIsOut: false,
        originValuedQty: 10,
        originValue: 100,
      }),
    ).toBe(0);
  });

  test('a zero origin quantity has no return value', () => {
    expect(
      computeValueFromReturns({
        quantity: 2,
        originIsOut: true,
        originValuedQty: 0,
        originValue: 100,
      }),
    ).toBe(0);
  });
});

describe('computeValueFromPreviousCompany (stock_move.py:731-741)', () => {
  const base = {
    quantity: 2,
    hasOriginMoves: true,
    sameCompany: false,
    originMoveCount: 1,
    originQuantity: 10,
    originValue: -100,
  };

  test('a single origin move in another company is inverted and prorated', () => {
    expect(computeValueFromPreviousCompany(base)).toBe(20);
  });

  test('same company, several origins or no origin give zero', () => {
    expect(computeValueFromPreviousCompany({ ...base, sameCompany: true })).toBe(0);
    expect(computeValueFromPreviousCompany({ ...base, originMoveCount: 2 })).toBe(0);
    expect(computeValueFromPreviousCompany({ ...base, hasOriginMoves: false })).toBe(0);
    expect(computeValueFromPreviousCompany({ ...base, originQuantity: 0 })).toBe(0);
  });
});
