// Odoo 20 sources:
// odoo-old/addons/website_sale/models/sale_order.py:282-291, 1141-1163, 1522-1569
import { describe, expect, test } from 'bun:test';

import {
  allProductAvailable,
  getAmountTotalExcludingDelivery,
  getCartQuantity,
  getNonDeliveryLines,
  getPreferredDeliveryMethod,
  getRemainingMinimumQty,
  getUpdatePricesLines,
  roundUpAwayFromZero,
} from '../index';

import type { CartLineFacts } from '../index';

function line(overrides: Partial<CartLineFacts> = {}): CartLineFacts {
  return {
    id: 1,
    productId: 10,
    isDelivery: false,
    isSellable: true,
    validityThrows: false,
    priceTotal: 110,
    priceSubtotal: 100,
    productUomQty: 1,
    availabilityOk: true,
    minimumQtyOk: true,
    ...overrides,
  };
}

describe('_get_cart_qty (sale_order.py:1522-1541)', () => {
  test('an empty order has no quantity', () => {
    expect(
      getCartQuantity({
        orderExists: false,
        lines: [line()],
        productId: 10,
        convertQuantity: (q) => q,
      }),
    ).toBe(0);
  });

  test('only the lines of the product are summed, the excluded one skipped', () => {
    expect(
      getCartQuantity({
        orderExists: true,
        lines: [
          line({ id: 1, productUomQty: 2 }),
          line({ id: 2, productUomQty: 3 }),
          line({ id: 3, productId: 11, productUomQty: 100 }),
        ],
        productId: 10,
        excludeLineId: 2,
        convertQuantity: (quantity) => quantity,
      }),
    ).toBe(2);
  });

  test('convert each line to the product UoM', () => {
    expect(
      getCartQuantity({
        orderExists: true,
        lines: [line({ productUomQty: 2, uomFactorToProductUom: 6 })],
        productId: 10,
        convertQuantity: (quantity, factor) => quantity * (factor ?? 1),
      }),
    ).toBe(12);
  });
});

describe('_get_remaining_minimum_qty (sale_order.py:1546-1563)', () => {
  test('no minimum means nothing remains', () => {
    expect(
      getRemainingMinimumQty({ minimumQuantity: 0, cartQuantity: 5, uomIsProductUom: true }),
    ).toBe(0);
  });

  test('the missing quantity is capped at zero', () => {
    expect(
      getRemainingMinimumQty({ minimumQuantity: 3, cartQuantity: 1, uomIsProductUom: true }),
    ).toBe(2);
    expect(
      getRemainingMinimumQty({ minimumQuantity: 3, cartQuantity: 5, uomIsProductUom: true }),
    ).toBe(0);
  });

  test('another UoM converts without rounding then rounds up', () => {
    const calls: number[] = [];
    expect(
      getRemainingMinimumQty({
        minimumQuantity: 3,
        cartQuantity: 1,
        uomIsProductUom: false,
        convertToUom: (quantity) => {
          calls.push(quantity);
          return quantity / 6;
        },
      }),
    ).toBe(1);
    expect(calls).toEqual([2]);
  });
});

describe('float_round UP (odoo/tools/float_utils.py:145-146)', () => {
  test('rounds away from zero', () => {
    expect(roundUpAwayFromZero(1.2)).toBe(2);
    expect(roundUpAwayFromZero(2)).toBe(2);
    expect(roundUpAwayFromZero(-1.2)).toBe(-2);
    expect(roundUpAwayFromZero(0)).toBe(0);
  });

  test('a float representation error does not round an integer up', () => {
    expect(roundUpAwayFromZero(2.0000000000000004)).toBe(2);
  });
});

describe('_all_product_available (sale_order.py:1565-1569)', () => {
  test('no line is available, any sold-out product is not', () => {
    expect(allProductAvailable([], () => true)).toBe(true);
    expect(allProductAvailable([line()], () => false)).toBe(true);
    expect(allProductAvailable([line(), line({ id: 2 })], (id) => id === 10)).toBe(false);
  });
});

describe('_get_preferred_delivery_method (sale_order.py:1141-1163)', () => {
  test('a compatible current method is kept', () => {
    expect(getPreferredDeliveryMethod({ carrierId: 1, availableMethodIds: [1, 2] })).toBe(1);
  });

  test('the partner default replaces an incompatible method', () => {
    expect(
      getPreferredDeliveryMethod({
        carrierId: 9,
        availableMethodIds: [1, 2],
        partnerShippingCarrierId: 2,
      }),
    ).toBe(2);
  });

  test('the first available method is the last fallback', () => {
    expect(getPreferredDeliveryMethod({ carrierId: 9, availableMethodIds: [1, 2] })).toBe(1);
    expect(getPreferredDeliveryMethod({ carrierId: 9, availableMethodIds: [] })).toBe(9);
  });
});

describe('line filters and totals (sale_order.py:282-291)', () => {
  test('delivery lines are excluded', () => {
    expect(
      getNonDeliveryLines([line({ id: 1 }), line({ id: 2, isDelivery: true })]).map((l) => l.id),
    ).toEqual([1]);
  });

  test('donation lines are excluded from price updates', () => {
    expect(
      getUpdatePricesLines([line({ id: 1 }), line({ id: 2, isDonation: true })]).map((l) => l.id),
    ).toEqual([1]);
  });

  test('the total excluding delivery sums price_total of non-delivery lines', () => {
    expect(
      getAmountTotalExcludingDelivery([
        line({ priceTotal: 110 }),
        line({ id: 2, priceTotal: 20, isDelivery: true }),
        line({ id: 3, priceTotal: 30 }),
      ]),
    ).toBe(140);
  });
});
