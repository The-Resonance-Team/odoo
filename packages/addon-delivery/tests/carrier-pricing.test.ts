// Odoo 20 source:
//   odoo-old/addons/delivery/models/delivery_carrier.py
import { describe, expect, test } from 'bun:test';

import {
  comparePriceRule,
  computePriceAvailable,
  computePriceDict,
  computePriceFromRules,
} from '../index';

const identityConvert = (amount: number) => amount;
const unit = { id: 1n, factor: 1 };
const dozen = { id: 2n, factor: 12 };

describe('price dictionaries and rules (delivery_carrier.py:596-623)', () => {
  test('wv falls back to volume * weight', () => {
    expect(computePriceDict({ total: 1, weight: 3, volume: 2, quantity: 4, wv: 0 })).toEqual({
      price: 1,
      volume: 2,
      weight: 3,
      wv: 6,
      quantity: 4,
    });
    expect(computePriceDict({ total: 1, weight: 3, volume: 2, quantity: 4, wv: 5 }).wv).toBe(5);
  });

  test('all five operators', () => {
    expect(comparePriceRule(5, '==', 5)).toBe(true);
    expect(comparePriceRule(5, '<=', 5)).toBe(true);
    expect(comparePriceRule(5, '<', 5)).toBe(false);
    expect(comparePriceRule(5, '>=', 4)).toBe(true);
    expect(comparePriceRule(5, '>', 5)).toBe(false);
  });

  test('the first matching rule wins', () => {
    const priceDict = computePriceDict({
      total: 0,
      weight: 1.5,
      volume: 2.5,
      quantity: 3,
      wv: 11.25,
    });
    // test_price_with_weight_volume_variable: qty 3 * list_price 2 * weight 1.5 * volume 2.5.
    expect(
      computePriceFromRules(
        [
          {
            variable: 'price',
            operator: '>=',
            maxValue: 0,
            listBasePrice: 0,
            listPrice: 2,
            variableFactor: 'wv',
          },
        ],
        priceDict,
      ),
    ).toBe(22.5);
    expect(
      computePriceFromRules(
        [
          {
            variable: 'quantity',
            operator: '>',
            maxValue: 10,
            listBasePrice: 99,
            listPrice: 0,
            variableFactor: 'quantity',
          },
          {
            variable: 'quantity',
            operator: '>=',
            maxValue: 0,
            listBasePrice: 1,
            listPrice: 2,
            variableFactor: 'quantity',
          },
        ],
        priceDict,
      ),
    ).toBe(7);
  });

  test('no matching rule raises the Odoo UserError text', () => {
    expect(() =>
      computePriceFromRules(
        [
          {
            variable: 'weight',
            operator: '>',
            maxValue: 100,
            listBasePrice: 1,
            listPrice: 0,
            variableFactor: 'weight',
          },
        ],
        computePriceDict({ total: 0, weight: 1, volume: 1, quantity: 1 }),
      ),
    ).toThrow('Not available for current order');
  });
});

describe('_get_price_available (delivery_carrier.py:567-594)', () => {
  const consuLine = {
    hasProduct: true,
    isDelivery: false,
    productType: 'consu',
    productWeight: 2,
    productVolume: 3,
    lineUnit: unit,
    productUnit: unit,
    productUomQty: 5,
    uomDigits: 2,
  };
  const quantityRule = {
    variable: 'quantity' as const,
    operator: '>=',
    maxValue: 0,
    listBasePrice: 0,
    listPrice: 2,
    variableFactor: 'quantity' as const,
  };
  const weightRule = {
    variable: 'weight' as const,
    operator: '<=',
    maxValue: 7,
    listBasePrice: 1,
    listPrice: 0,
    variableFactor: 'weight' as const,
  };

  test('weight, volume and quantity come from the shippable lines', () => {
    expect(
      computePriceAvailable({
        lines: [
          consuLine,
          { ...consuLine, productType: 'service' },
          { ...consuLine, isDelivery: true },
          { ...consuLine, state: 'cancel' },
        ],
        amountTotalWithoutDelivery: 100,
        shippingWeight: 0,
        companyCurrencyId: 1n,
        orderCurrencyId: 1n,
        convert: identityConvert,
        rules: [quantityRule],
      }),
    ).toBe(10);
  });

  test('the context weight wins over the shipping weight, which wins over the computed one', () => {
    const input = {
      lines: [consuLine],
      amountTotalWithoutDelivery: 100,
      companyCurrencyId: 1n,
      orderCurrencyId: 1n,
      convert: identityConvert,
      rules: [weightRule],
    };
    expect(computePriceAvailable({ ...input, orderWeight: 5, shippingWeight: 6 })).toBe(1);
    expect(computePriceAvailable({ ...input, orderWeight: 0, shippingWeight: 6 })).toBe(1);
    // The computed weight is 10, over the rule's 7.
    expect(() => computePriceAvailable({ ...input, orderWeight: 0, shippingWeight: 0 })).toThrow(
      'Not available for current order',
    );
  });

  test('the ordered quantity is converted to the product UoM', () => {
    expect(
      computePriceAvailable({
        lines: [{ ...consuLine, lineUnit: dozen, productUomQty: 1 }],
        amountTotalWithoutDelivery: 0,
        shippingWeight: 0,
        companyCurrencyId: 1n,
        orderCurrencyId: 1n,
        convert: identityConvert,
        rules: [quantityRule],
      }),
    ).toBe(24);
  });

  test('the order total is converted from the order to the company currency', () => {
    expect(
      computePriceAvailable({
        lines: [],
        amountTotalWithoutDelivery: 100,
        shippingWeight: 0,
        companyCurrencyId: 1n,
        orderCurrencyId: 2n,
        convert: (amount) => amount * 2,
        rules: [
          {
            variable: 'price',
            operator: '>=',
            maxValue: 200,
            listBasePrice: 1,
            listPrice: 0,
            variableFactor: 'price',
          },
        ],
      }),
    ).toBe(1);
  });
});
