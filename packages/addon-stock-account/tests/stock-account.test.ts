import { describe, expect, test } from 'bun:test';

import {
  computeAccountMovePriceUnit,
  computeAccountMoveValuedQty,
  MULTI_PRODUCT_PRICE_UNIT_ERROR,
  type AccountMovePriceUnit,
  type ValuedQtyMove,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py (pinned
// 67611077d3ee). Odoo cases: addons/stock_account/tests/test_stockvaluation.py
// asserts move1._get_price_unit() == 10.0 after receiving 10 @ 10 (:101) and
// move2._get_price_unit() == 12.0 after receiving 10 @ 12 (:700);
// test_stockvaluationlayer.py:1120 asserts a move's price unit equals the
// product standard price. The move-line gathers and the UoM conversions are
// the ORM's.

const valuedMove = (overrides: Partial<ValuedQtyMove> = {}): ValuedQtyMove => ({
  state: 'done',
  isIn: false,
  isOut: false,
  isDropship: false,
  computedIsIn: false,
  computedIsOut: false,
  inMoveLinesQuantity: 0,
  outMoveLinesQuantity: 0,
  quantityProductUom: 0,
  lotMoveLinesQuantity: 0,
  ...overrides,
});

const priceMove = (overrides: Partial<AccountMovePriceUnit> = {}): AccountMovePriceUnit => ({
  productId: 1n,
  value: 0,
  isStorable: true,
  isOut: false,
  quantityProductUom: 0,
  valuedQtySigned: 0,
  ...overrides,
});

describe('computeAccountMoveValuedQty (_get_valued_qty, :661-675)', () => {
  test('a done incoming move values its incoming move lines', () => {
    expect(computeAccountMoveValuedQty(valuedMove({ isIn: true, inMoveLinesQuantity: 10 }))).toBe(
      10,
    );
  });

  test('a done outgoing move values its outgoing move lines', () => {
    expect(computeAccountMoveValuedQty(valuedMove({ isOut: true, outMoveLinesQuantity: 3 }))).toBe(
      3,
    );
  });

  test('signed negates an outgoing quantity', () => {
    expect(
      computeAccountMoveValuedQty(valuedMove({ isOut: true, outMoveLinesQuantity: 3 }), {
        signed: true,
      }),
    ).toBe(-3);
  });

  test('a non-done move asks the computed directions', () => {
    expect(
      computeAccountMoveValuedQty(
        valuedMove({ state: 'assigned', computedIsIn: true, inMoveLinesQuantity: 7 }),
      ),
    ).toBe(7);
    expect(
      computeAccountMoveValuedQty(
        valuedMove({ state: 'assigned', computedIsOut: true, outMoveLinesQuantity: 4 }),
        { signed: true },
      ),
    ).toBe(-4);
  });

  test('a done move ignores the computed directions', () => {
    expect(
      computeAccountMoveValuedQty(valuedMove({ computedIsIn: true, inMoveLinesQuantity: 7 })),
    ).toBe(0);
  });

  test('a dropshipped move values its moved quantity', () => {
    expect(
      computeAccountMoveValuedQty(valuedMove({ isDropship: true, quantityProductUom: 6 })),
    ).toBe(6);
  });

  test('a dropshipped move with a lot values its lot move lines', () => {
    expect(
      computeAccountMoveValuedQty(
        valuedMove({ isDropship: true, quantityProductUom: 6, lotMoveLinesQuantity: 4 }),
        { hasLot: true },
      ),
    ).toBe(4);
  });

  test('a move that is neither in, out nor dropshipped values zero', () => {
    expect(computeAccountMoveValuedQty(valuedMove({ inMoveLinesQuantity: 5 }))).toBe(0);
  });
});

describe('computeAccountMovePriceUnit (_get_price_unit, :401-425)', () => {
  test('one incoming move divides its value by its valued quantity', () => {
    expect(computeAccountMovePriceUnit([priceMove({ value: 100, valuedQtySigned: 10 })])).toBe(10);
  });

  test('a second layer at 12 gives a unit price of 12', () => {
    expect(computeAccountMovePriceUnit([priceMove({ value: 120, valuedQtySigned: 10 })])).toBe(12);
  });

  test('moves of the same product are summed', () => {
    expect(
      computeAccountMovePriceUnit([
        priceMove({ value: 100, valuedQtySigned: 10 }),
        priceMove({ value: 80, valuedQtySigned: 10 }),
      ]),
    ).toBe(9);
  });

  test('a move without product does not count as a second product', () => {
    expect(
      computeAccountMovePriceUnit([
        priceMove({ productId: null, value: 20, valuedQtySigned: 2 }),
        priceMove({ value: 80, valuedQtySigned: 8 }),
      ]),
    ).toBe(10);
  });

  test('include_consigned divides by the signed moved quantity', () => {
    expect(
      computeAccountMovePriceUnit([priceMove({ value: -50, isOut: true, quantityProductUom: 5 })], {
        includeConsigned: true,
      }),
    ).toBe(10);
  });

  test('include_consigned keeps an incoming quantity positive', () => {
    expect(
      computeAccountMovePriceUnit([priceMove({ value: 100, quantityProductUom: 10 })], {
        includeConsigned: true,
      }),
    ).toBe(10);
  });

  test('include_consumable values a storable at abs(value) and a consumable at _get_value', () => {
    expect(
      computeAccountMovePriceUnit(
        [
          priceMove({ value: -40, quantityProductUom: 4 }),
          priceMove({ isStorable: false, value: 0, consumableValue: 20, quantityProductUom: 2 }),
        ],
        { includeConsumable: true },
      ),
    ).toBe(10);
  });

  test('several products use the finished product standard price', () => {
    expect(
      computeAccountMovePriceUnit(
        [
          priceMove({ productId: 1n, value: 100, valuedQtySigned: 10 }),
          priceMove({ productId: 2n }),
        ],
        { productStandardPrice: 7 },
      ),
    ).toBe(7);
  });

  test('several products without a product raise the kit error', () => {
    expect(() =>
      computeAccountMovePriceUnit([priceMove({ productId: 1n }), priceMove({ productId: 2n })]),
    ).toThrow(MULTI_PRODUCT_PRICE_UNIT_ERROR);
  });

  test('a zero denominator gives zero', () => {
    expect(computeAccountMovePriceUnit([priceMove({ value: 100, valuedQtySigned: 0 })])).toBe(0);
    expect(computeAccountMovePriceUnit([])).toBe(0);
  });
});
