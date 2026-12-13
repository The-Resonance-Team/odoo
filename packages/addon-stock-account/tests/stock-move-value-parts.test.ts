import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computePriceUnitDelivery,
  getValueFromPreviousCompany,
  getValueFromReturns,
  getValueFromStdPrice,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/stock_move.py.
const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

describe('computePriceUnitDelivery (stock_move.py:935-953)', () => {
  const regular = {
    valuedQty: 3,
    dropshipped: false,
    dropshippedReturned: false,
    isOut: true,
    isIn: false,
    originReturned: false,
    toRefund: false,
  };
  const returned = {
    ...regular,
    isOut: false,
    isIn: true,
    originReturned: true,
    toRefund: true,
    valuedQty: 1,
  };
  const dropship = { ...regular, valuedQty: 2, dropshipped: true };

  test('dropship and regular moves are weighted, returns deducted', () => {
    // dropship 2@5 = 10; regular 3@10 = 30 minus 1@10 returned = 20;
    // regular quantity 2; total quantity 4 -> 30 / 4.
    expect(
      computePriceUnitDelivery({
        moves: [regular, returned, dropship],
        dropshipPriceUnit: 5,
        regularPriceUnit: 10,
        returnedPriceUnit: 10,
        fallbackPriceUnit: 99,
      }),
    ).toBe(7.5);
  });

  test('a return not marked to refund is left out', () => {
    expect(
      computePriceUnitDelivery({
        moves: [regular, { ...returned, toRefund: false }],
        dropshipPriceUnit: 0,
        regularPriceUnit: 10,
        returnedPriceUnit: 10,
        fallbackPriceUnit: 99,
      }),
    ).toBe(10);
  });

  test('no quantity left falls back to the overall price unit', () => {
    expect(
      computePriceUnitDelivery({
        moves: [{ ...regular, valuedQty: 0 }],
        dropshipPriceUnit: 0,
        regularPriceUnit: 10,
        returnedPriceUnit: 10,
        fallbackPriceUnit: 99,
      }),
    ).toBe(99);
  });
});

describe('getValueFromReturns (stock_move.py:702-711)', () => {
  test('a return of an outgoing move takes the origin unit cost', () => {
    expect(
      getValueFromReturns({
        originIsOut: true,
        originValuedQty: 10,
        originValue: -100,
        quantity: 4,
        uom: unit,
        digits: 2,
      }),
    ).toEqual({ value: 40, quantity: 4 });
  });

  test('a zero origin quantity gives no value', () => {
    expect(
      getValueFromReturns({
        originIsOut: true,
        originValuedQty: 0,
        originValue: -100,
        quantity: 4,
        uom: unit,
        digits: 2,
      }),
    ).toEqual({ value: 0, quantity: 4 });
  });

  test('an origin that is not outgoing gives nothing', () => {
    expect(
      getValueFromReturns({
        originIsOut: false,
        originValuedQty: 10,
        originValue: 100,
        quantity: 4,
        uom: unit,
        digits: 2,
      }),
    ).toEqual({ value: 0, quantity: 0 });
  });
});

describe('getValueFromStdPrice (stock_move.py:713-729)', () => {
  const base = {
    quantity: 3,
    productStandardPrice: 10,
    lotValuated: false,
    lotCount: 0,
    costMethod: 'average' as const,
    moveValue: 100,
    valuedQty: 10,
  };

  test('the quantity is valued at the product standard price', () => {
    expect(getValueFromStdPrice(base)).toEqual({ value: 30, quantity: 3 });
  });

  test('a forced standard price wins', () => {
    expect(getValueFromStdPrice({ ...base, forcedStdPrice: 8 })).toEqual({
      value: 24,
      quantity: 3,
    });
  });

  test('a single lot on a lot-valuated product uses the lot price', () => {
    expect(
      getValueFromStdPrice({
        ...base,
        lotValuated: true,
        lotCount: 1,
        lotStandardPrice: 12,
      }),
    ).toEqual({ value: 36, quantity: 3 });
  });

  test('a FIFO move without a price uses its own unit value', () => {
    expect(getValueFromStdPrice({ ...base, productStandardPrice: 0, costMethod: 'fifo' })).toEqual({
      value: 30,
      quantity: 3,
    });
  });

  test('a FIFO move with no valued quantity keeps the zero price', () => {
    expect(
      getValueFromStdPrice({
        ...base,
        productStandardPrice: 0,
        costMethod: 'fifo',
        valuedQty: 0,
      }),
    ).toEqual({ value: 0, quantity: 3 });
  });
});

describe('getValueFromPreviousCompany (stock_move.py:731-741)', () => {
  const base = {
    hasOriginMoves: true,
    originCompanyId: 2n,
    companyId: 1n,
    originMoveCount: 1,
    originQuantity: 10,
    originValue: -100,
    quantity: 5,
  };

  test('an inter-company origin value is inverted', () => {
    expect(getValueFromPreviousCompany(base)).toEqual({ value: 50, quantity: 5 });
  });

  test('the same company gives nothing', () => {
    expect(getValueFromPreviousCompany({ ...base, originCompanyId: 1n })).toEqual({
      value: 0,
      quantity: 0,
    });
  });

  test('several origin moves give nothing', () => {
    expect(getValueFromPreviousCompany({ ...base, originMoveCount: 2 })).toEqual({
      value: 0,
      quantity: 0,
    });
  });

  test('no origin move or zero origin quantity gives no value', () => {
    expect(getValueFromPreviousCompany({ ...base, hasOriginMoves: false })).toEqual({
      value: 0,
      quantity: 0,
    });
    expect(getValueFromPreviousCompany({ ...base, originQuantity: 0 })).toEqual({
      value: 0,
      quantity: 5,
    });
  });
});
