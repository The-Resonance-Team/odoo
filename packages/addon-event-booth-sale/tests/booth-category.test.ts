// Odoo 20 source (pinned 67611077d3ee):
//   odoo-old/addons/event_booth_sale/models/event_booth_category.py:41-87
// Odoo tests: test_event_booth_sale.py test_event_booth_prices_with_sale_order
// (a 20.0 product price, a 10% tax and later a 100.0 category price).
import { describe, expect, test } from 'bun:test';

import {
  checkBoothCategoryServiceTracking,
  computeBoothCategoryImage,
  computeBoothCategoryPrice,
  computeBoothCategoryPriceIncl,
  computeBoothCategoryPriceReduce,
  computeBoothCategoryPriceReduceTaxinc,
} from '../index';

import type { BoothCategoryTaxInput } from '../index';

/** A 10% tax engine: the Odoo test tax_10. */
function tenPercentTax({ price }: BoothCategoryTaxInput): number {
  return price * 1.1;
}

const taxFields = {
  currencyId: 1n,
  productId: 3n,
  taxIds: [4n],
  computeTaxes: tenPercentTax,
} as const;

describe('event.booth.category price computes (event_booth_category.py:57-87)', () => {
  test('the price is the product list price plus extra', () => {
    // _compute_price (:57-63): 20.0 list price from the Odoo test product.
    expect(computeBoothCategoryPrice({ hasProduct: true, listPrice: 20, priceExtra: 0 })).toBe(20);
    expect(computeBoothCategoryPrice({ hasProduct: true, listPrice: 20, priceExtra: 5 })).toBe(25);
  });

  test('no product or a zero list price assigns nothing', () => {
    // No else branch: the stored value is kept, modelled by null.
    expect(
      computeBoothCategoryPrice({ hasProduct: false, listPrice: 20, priceExtra: 0 }),
    ).toBeNull();
    expect(computeBoothCategoryPrice({ hasProduct: true, listPrice: 0, priceExtra: 0 })).toBeNull();
  });

  test('the tax-included price is taxed only with a product and a price', () => {
    // _compute_price_incl (:65-74): 20.0 + 10% = 22.0, the Odoo assertion.
    expect(
      computeBoothCategoryPriceIncl({ ...taxFields, hasProduct: true, price: 20 }),
    ).toBeCloseTo(22);
    expect(
      computeBoothCategoryPriceIncl({ ...taxFields, hasProduct: true, price: 100 }),
    ).toBeCloseTo(110);
    expect(computeBoothCategoryPriceIncl({ ...taxFields, hasProduct: false, price: 20 })).toBe(0);
    expect(computeBoothCategoryPriceIncl({ ...taxFields, hasProduct: true, price: 0 })).toBe(0);
  });

  test('the tax engine receives the category price and product tax fields', () => {
    const seen: BoothCategoryTaxInput[] = [];
    computeBoothCategoryPriceIncl({
      ...taxFields,
      hasProduct: true,
      price: 20,
      computeTaxes: (input) => {
        seen.push(input);
        return 22;
      },
    });
    expect(seen).toEqual([{ price: 20, currencyId: 1n, productId: 3n, taxIds: [4n] }]);
  });

  test('the reduced price applies the contextual discount', () => {
    // _compute_price_reduce (:76-81): (1 - 10%) * 100 = 90, the discount
    // pricelist case of the Odoo test.
    expect(computeBoothCategoryPriceReduce({ price: 100, contextualDiscount: 0.1 })).toBe(90);
    expect(computeBoothCategoryPriceReduce({ price: 100, contextualDiscount: 0 })).toBe(100);
    expect(computeBoothCategoryPriceReduce({ price: 20, contextualDiscount: 0 })).toBe(20);
  });

  test('the reduced tax-included price falls back to zero', () => {
    // _compute_price_reduce_taxinc (:83-87): taxes['total_included'] or 0.
    expect(computeBoothCategoryPriceReduceTaxinc({ ...taxFields, priceReduce: 90 })).toBeCloseTo(
      99,
    );
    expect(
      computeBoothCategoryPriceReduceTaxinc({
        ...taxFields,
        priceReduce: 0,
        computeTaxes: () => 0,
      }),
    ).toBe(0);
  });
});

describe('event.booth.category image and product check (event_booth_category.py:41-55)', () => {
  test('the category keeps its image and takes the product one when empty', () => {
    // _compute_image_1920 (:52-55).
    expect(computeBoothCategoryImage({ currentImage: 'cat', productImage: 'prod' })).toBe('cat');
    expect(computeBoothCategoryImage({ currentImage: null, productImage: 'prod' })).toBe('prod');
    expect(computeBoothCategoryImage({ currentImage: '', productImage: null })).toBeNull();
  });

  test('the product must be tracked as an event booth', () => {
    // _check_service_tracking (:41-50), with the space before the comma.
    expect(
      checkBoothCategoryServiceTracking({
        hasProduct: true,
        productName: 'Booth Product',
        serviceTracking: 'event',
      }),
    ).toBe(
      'The product, Booth Product , is used for Event Booth, it must have service_tracking set to "Event Booth".',
    );
    expect(
      checkBoothCategoryServiceTracking({
        hasProduct: true,
        productName: 'Booth Product',
        serviceTracking: 'event_booth',
      }),
    ).toBeNull();
    expect(
      checkBoothCategoryServiceTracking({
        hasProduct: false,
        productName: 'Booth Product',
        serviceTracking: null,
      }),
    ).toBeNull();
  });
});
