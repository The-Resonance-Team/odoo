import { describe, expect, test } from 'bun:test';

import { computePricelistItemPrice, isDiscountRule } from '../index';

describe('_is_discount_rule (product_pricelist_item.py:483-487)', () => {
  test('only a positive discount rule lowers the price', () => {
    expect(isDiscountRule({ computePrice: 'discount', priceDiscount: 10 })).toBe(true);
    expect(isDiscountRule({ computePrice: 'discount', priceDiscount: 0 })).toBe(false);
    expect(isDiscountRule({ computePrice: 'markup', priceDiscount: 10 })).toBe(false);
    expect(isDiscountRule({ computePrice: 'fixed' })).toBe(false);
  });
});

describe('fixed branch of _compute_price (product_pricelist_item.py:567-583)', () => {
  test('a fixed price adds the resolved extra price', () => {
    expect(
      computePricelistItemPrice({ computePrice: 'fixed', fixedPrice: 99 }, { basePrice: 100 }),
    ).toBe(99);
    expect(
      computePricelistItemPrice(
        { computePrice: 'fixed', fixedPrice: 99 },
        { basePrice: 100, extraPrice: 2 },
      ),
    ).toBe(101);
  });
});

describe('discount and markup branch (product_pricelist_item.py:587-604)', () => {
  // Odoo's test_10_calculation_price_of_products_pricelist asserts these
  // discounts against lst_price (test_product_pricelist.py:155-183).
  test('a 10% discount and a 5% discount', () => {
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 10 },
        { basePrice: 100 },
      ),
    ).toBe(90);
    expect(
      computePricelistItemPrice({ computePrice: 'discount', priceDiscount: 5 }, { basePrice: 100 }),
    ).toBe(95);
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 30 },
        { basePrice: 100 },
      ),
    ).toBe(70);
  });

  test('a negative discount is Odoo markup', () => {
    expect(
      computePricelistItemPrice({ computePrice: 'markup', priceDiscount: -10 }, { basePrice: 100 }),
    ).toBe(110);
  });

  test('price_round rounds with float_round', () => {
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 33.333, priceRound: 0.01 },
        { basePrice: 100 },
      ),
    ).toBe(66.67);
  });

  test('a zero price_round does not round', () => {
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 33.333, priceRound: 0 },
        { basePrice: 100 },
      ),
    ).toBe(100 - 100 * (33.333 / 100));
  });

  test('surcharge, min margin and max margin apply in order', () => {
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 10, priceSurcharge: 3 },
        { basePrice: 100 },
      ),
    ).toBe(93);
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: 50, priceMinMargin: 10 },
        { basePrice: 100 },
      ),
    ).toBe(110);
    expect(
      computePricelistItemPrice(
        { computePrice: 'discount', priceDiscount: -20, priceMaxMargin: 5 },
        { basePrice: 100 },
      ),
    ).toBe(105);
  });

  test('zero surcharge and margins are ignored', () => {
    expect(
      computePricelistItemPrice(
        {
          computePrice: 'discount',
          priceDiscount: 10,
          priceSurcharge: 0,
          priceMinMargin: 0,
          priceMaxMargin: 0,
        },
        { basePrice: 100 },
      ),
    ).toBe(90);
  });
});

describe('other rules (product_pricelist_item.py:605-606)', () => {
  test('an empty or extended rule returns the base price', () => {
    expect(computePricelistItemPrice({}, { basePrice: 42 })).toBe(42);
    expect(computePricelistItemPrice({ computePrice: 'formula' }, { basePrice: 42 })).toBe(42);
  });
});
