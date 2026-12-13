import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computePriceUnit, computePriceUnitDropshipped } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.
const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const move = {
  value: 100,
  quantity: 10,
  uom: unit,
  productUom: unit,
  isOut: false,
  isStorable: true,
  valuedQtySigned: 10,
  computedValue: 0,
};

describe('computePriceUnit (stock_move.py:401-425)', () => {
  test('a single incoming move prices at value per valued quantity', () => {
    // test_stockvaluation.py:92-130: 10 units at 10 -> price unit 10.
    expect(computePriceUnit({ productCount: 1, digits: 2, moves: [move] })).toBe(10);
  });

  test('several moves are averaged on their signed valued quantity', () => {
    // test_fifo_perpetual_1: receive 10@10 then 10@8 -> 180 / 20.
    expect(
      computePriceUnit({
        productCount: 1,
        digits: 2,
        moves: [move, { ...move, value: 80, valuedQtySigned: 10 }],
      }),
    ).toBe(9);
  });

  test('an outgoing move carries a negative signed quantity', () => {
    expect(
      computePriceUnit({
        productCount: 1,
        digits: 2,
        moves: [{ ...move, isOut: true, value: -30, valuedQtySigned: -3 }],
      }),
    ).toBe(10);
  });

  test('an empty move set prices at zero', () => {
    expect(computePriceUnit({ productCount: 1, digits: 2, moves: [] })).toBe(0);
  });

  test('several products need the finished product standard price', () => {
    expect(
      computePriceUnit({ productCount: 2, digits: 2, moves: [move], productStandardPrice: 12 }),
    ).toBe(12);
    expect(() => computePriceUnit({ productCount: 2, digits: 2, moves: [move] })).toThrow(
      'Product should be passed',
    );
  });

  test('consigned quantities are counted with their sign', () => {
    // Quantities are converted to the product UoM; outgoing quantities are
    // subtracted. 10 in at 10 -> 10; an out move makes the sum negative.
    expect(
      computePriceUnit({ productCount: 1, digits: 2, moves: [move], includeConsigned: true }),
    ).toBe(10);
    expect(
      computePriceUnit({
        productCount: 1,
        digits: 2,
        moves: [{ ...move, isOut: true, value: -100 }],
        includeConsigned: true,
      }),
    ).toBe(10);
  });

  test('consumables are valued at their computed value', () => {
    // Storable moves keep abs(value); consumables use _get_value().
    expect(
      computePriceUnit({
        productCount: 1,
        digits: 2,
        moves: [
          { ...move, value: -30, quantity: 3, computedValue: 0 },
          { ...move, isStorable: false, value: 0, quantity: 1, computedValue: 7 },
        ],
        includeConsumable: true,
      }),
    ).toBe(37 / 4);
  });

  test('the move quantity is converted to the product UoM', () => {
    // 1 dozen moved at 120 is 12 product units at 10.
    expect(
      computePriceUnit({
        productCount: 1,
        digits: 2,
        moves: [{ ...move, value: 120, quantity: 1, uom: dozen }],
        includeConsigned: true,
      }),
    ).toBe(10);
  });
});

describe('computePriceUnitDropshipped (stock_move.py:955-959)', () => {
  test('the dropship price is the weighted move value', () => {
    expect(
      computePriceUnitDropshipped([
        { value: 70, valuedQty: 10 },
        { value: 30, valuedQty: 10 },
      ]),
    ).toBe(5);
  });

  test('no quantity gives zero', () => {
    expect(computePriceUnitDropshipped([{ value: 70, valuedQty: 0 }])).toBe(0);
  });
});
