import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeProductLstPrice,
  computeProductPriceExtra,
  getTemplateAttributesExtraPrice,
  getVariantAttributesExtraPrice,
  priceCompute,
} from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

describe('price fields (product_product.py:461-475)', () => {
  test('price_extra is the sum of the attribute value extras', () => {
    expect(computeProductPriceExtra([])).toBe(0);
    expect(computeProductPriceExtra([{ priceExtra: 1.5 }, { priceExtra: 2 }])).toBe(3.5);
  });

  test('lst_price is list_price plus price_extra', () => {
    expect(computeProductLstPrice(10, 2.5)).toBe(12.5);
    expect(computeProductLstPrice(10, 0)).toBe(10);
  });
});

describe('attribute extra prices (product_template.py:1067-1070, product_product.py:1350-1353)', () => {
  test('the template sums the current attribute extras', () => {
    expect(getTemplateAttributesExtraPrice([])).toBe(0);
    expect(getTemplateAttributesExtraPrice([1.25, 2])).toBe(3.25);
  });

  test('the variant uses lst_price minus list_price plus the no-variant extra', () => {
    expect(getVariantAttributesExtraPrice(12.5, 10)).toBe(2.5);
    expect(getVariantAttributesExtraPrice(12.5, 10, 1)).toBe(3.5);
  });
});

describe('_price_compute (product_template.py:1072-1102, product_product.py:1355-1384)', () => {
  test('list_price adds the attributes extra price', () => {
    expect(priceCompute({ priceType: 'list_price', price: 10, attributesExtraPrice: 2 })).toBe(12);
  });

  test('standard_price falls back to the first variant only when zero', () => {
    expect(
      priceCompute({
        priceType: 'standard_price',
        price: 0,
        hasVariants: true,
        firstVariantStandardPrice: 7,
      }),
    ).toBe(7);
    expect(
      priceCompute({
        priceType: 'standard_price',
        price: 3,
        hasVariants: true,
        firstVariantStandardPrice: 7,
      }),
    ).toBe(3);
    expect(priceCompute({ priceType: 'standard_price', price: 0 })).toBe(0);
  });

  test('another price type is only defaulted', () => {
    expect(priceCompute({ priceType: 'price_extra', price: 5, attributesExtraPrice: 2 })).toBe(5);
  });

  test('a requested unit converts the price with uom._compute_price', () => {
    // 2 in units is 24 in dozens (factors run opposite to quantities).
    expect(
      priceCompute({ priceType: 'list_price', price: 2, uom: { from: unit, to: dozen } }),
    ).toBe(24);
  });

  test('currency conversion is the caller callback, applied last', () => {
    expect(
      priceCompute({ priceType: 'list_price', price: 10, convertCurrency: (amount) => amount * 2 }),
    ).toBe(20);
    expect(
      priceCompute({
        priceType: 'list_price',
        price: 10,
        uom: { from: unit, to: dozen },
        convertCurrency: (amount) => amount * 2,
      }),
    ).toBe(240);
  });

  test('zero becomes 0.0 while NaN stays truthy, like the Python or', () => {
    expect(priceCompute({ priceType: 'price_extra', price: 0 })).toBe(0);
    expect(priceCompute({ priceType: 'price_extra', price: Number.NaN })).toBe(Number.NaN);
  });
});
