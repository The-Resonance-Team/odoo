// Odoo 20 source:
// odoo-old/addons/website_sale/models/sale_order_line.py:11-263
import { describe, expect, test } from 'bun:test';

import {
  computeNameShort,
  formatOdooGeneral,
  getCartDisplayPrice,
  getDescriptionFollowingLines,
  getDisplayedQuantity,
  getDisplayedUnitPrice,
  getLineHeader,
  getMaxAvailableQty,
  getMaxLineQty,
  getMinimumQtyReachedMessage,
  getOrderDate,
  getShopWarningMinimumQty,
  getShopWarningStock,
  getStrikethroughPrice,
  isReorderAllowed,
  isSellable,
  roundHalfEven,
  showLineInCart,
} from '../index';

describe('name helpers (sale_order_line.py:22-47)', () => {
  test('_compute_name_short prefers the product display name', () => {
    expect(computeNameShort('Chair (Red)', 'Chair\nlong description')).toBe('Chair (Red)');
    expect(computeNameShort(undefined, 'Chair\nlong description')).toBe('Chair');
    expect(computeNameShort(null, '')).toBe('');
  });

  test('get_description_following_lines splits on every line ending', () => {
    expect(getDescriptionFollowingLines('a\r\nb\rc\nd')).toEqual(['a', 'b', 'c', 'd']);
  });

  test('_get_line_header shows the product name when attributes are set', () => {
    expect(
      getLineHeader({ hasAttributeValues: true, nameShort: 'short', productName: 'Chair' }),
    ).toBe('Chair');
    expect(
      getLineHeader({ hasAttributeValues: false, nameShort: 'short', productName: 'Chair' }),
    ).toBe('short');
  });
});

describe('_get_order_date (sale_order_line.py:49-55)', () => {
  test('a draft website cart uses now', () => {
    expect(getOrderDate({ websiteId: 1, state: 'draft', now: 'now', fallback: 'old' })).toBe('now');
  });

  test('other states and no website keep the fallback', () => {
    expect(getOrderDate({ websiteId: 1, state: 'sale', now: 'now', fallback: 'old' })).toBe('old');
    expect(getOrderDate({ websiteId: false, state: 'draft', now: 'now', fallback: 'old' })).toBe(
      'old',
    );
  });
});

describe('_get_displayed_unit_price (sale_order_line.py:57-65)', () => {
  const computeAll = (unitPrice: number) => ({
    total_excluded: unitPrice,
    total_included: unitPrice * 1.21,
  });

  test('the website tax display selects the field', () => {
    expect(
      getDisplayedUnitPrice({
        websiteTaxDisplay: 'tax_excluded',
        productType: 'consu',
        priceUnit: 100,
        displayPriceIgnoreCombo: 0,
        computeAll,
      }),
    ).toBe(100);
    expect(
      getDisplayedUnitPrice({
        websiteTaxDisplay: 'tax_included',
        productType: 'consu',
        priceUnit: 100,
        displayPriceIgnoreCombo: 0,
        computeAll,
      }),
    ).toBeCloseTo(121);
  });

  test('a combo line uses the price computed without combo items', () => {
    expect(
      getDisplayedUnitPrice({
        websiteTaxDisplay: 'tax_excluded',
        productType: 'combo',
        priceUnit: 100,
        displayPriceIgnoreCombo: 42,
        computeAll,
      }),
    ).toBe(42);
  });
});

describe('_get_displayed_quantity (sale_order_line.py:86-90)', () => {
  test('whole quantities are integers', () => {
    expect(getDisplayedQuantity(2, 2)).toBe(2);
  });

  test('fractional quantities keep their decimals', () => {
    expect(getDisplayedQuantity(2.5, 2)).toBe(2.5);
    expect(getDisplayedQuantity(2.25, 1)).toBe(2.2);
  });

  test('rounding is half-even like Python round', () => {
    expect(roundHalfEven(2.5, 0)).toBe(2);
    expect(roundHalfEven(3.5, 0)).toBe(4);
    expect(roundHalfEven(-2.5, 0)).toBe(-2);
    expect(roundHalfEven(1.25, 1)).toBe(1.2);
    expect(roundHalfEven(1.35, 1)).toBe(1.4);
  });
});

describe('_is_reorder_allowed (sale_order_line.py:92-99)', () => {
  test('needs a product, add-to-cart, a product line and no combo item', () => {
    const base = { hasProduct: true, isAddToCartAllowed: true, isProductLine: true };
    expect(isReorderAllowed(base)).toBe(true);
    expect(isReorderAllowed({ ...base, comboItemId: 3 })).toBe(false);
    expect(isReorderAllowed({ ...base, hasProduct: false })).toBe(false);
  });
});

describe('_get_cart_display_price (sale_order_line.py:101-108)', () => {
  const lines = [
    { priceSubtotal: 100, priceTotal: 121 },
    { priceSubtotal: 50, priceTotal: 60.5 },
  ];

  test('tax excluded sums subtotals', () => {
    expect(getCartDisplayPrice({ websiteTaxDisplay: 'tax_excluded', lines })).toBe(150);
  });

  test('tax included sums totals', () => {
    expect(getCartDisplayPrice({ websiteTaxDisplay: 'tax_included', lines })).toBeCloseTo(181.5);
  });
});

describe('_should_show_strikethrough_price (sale_order_line.py:132-141)', () => {
  test('the Python and chain keeps its value', () => {
    expect(getStrikethroughPrice({ discount: 0, isSellable: true, displayedUnitPrice: 10 })).toBe(
      0,
    );
    expect(getStrikethroughPrice({ discount: 10, isSellable: false, displayedUnitPrice: 10 })).toBe(
      false,
    );
    expect(getStrikethroughPrice({ discount: 10, isSellable: true, displayedUnitPrice: 10 })).toBe(
      10,
    );
    expect(getStrikethroughPrice({ discount: 10, isSellable: true, displayedUnitPrice: 0 })).toBe(
      0,
    );
  });
});

describe('_is_sellable (sale_order_line.py:143-152)', () => {
  test('needs a published product and no delivery line', () => {
    expect(isSellable({ hasProduct: true, isPublished: true, isDelivery: false })).toBe(true);
    expect(isSellable({ hasProduct: true, isPublished: false, isDelivery: false })).toBe(false);
    expect(isSellable({ hasProduct: true, isPublished: true, isDelivery: true })).toBe(false);
  });
});

describe('quantity and warning helpers (sale_order_line.py:171-265)', () => {
  test('the minimum quantity message uses the product minimum', () => {
    expect(getMinimumQtyReachedMessage(3)).toBe(
      'The minimum quantity to purchase for this product is 3.',
    );
  });

  test('the max line quantity adds the available quantity, null stays null', () => {
    expect(getMaxLineQty(2, 3)).toBe(5);
    expect(getMaxLineQty(2, null)).toBeNull();
  });

  test('the max available quantity is the tightest free minus cart, null without lines', () => {
    expect(getMaxAvailableQty([])).toBeNull();
    expect(
      getMaxAvailableQty([
        { cartQuantity: 2, freeQuantity: 10 },
        { cartQuantity: 4, freeQuantity: 8 },
      ]),
    ).toBe(4);
  });

  test('%g formatting matches Python for common values', () => {
    expect(formatOdooGeneral(0)).toBe('0');
    expect(formatOdooGeneral(12)).toBe('12');
    expect(formatOdooGeneral(1.5)).toBe('1.5');
    expect(formatOdooGeneral(1234567)).toBe('1.23457e+06');
    expect(formatOdooGeneral(0.00001)).toBe('1e-05');
  });

  test('the stock warning distinguishes no stock from partial stock', () => {
    expect(
      getShopWarningStock({ availableQuantity: 0, desiredQuantity: 1, productName: 'Chair' }),
    ).toBe('This product is no longer available.');
    expect(
      getShopWarningStock({ availableQuantity: 2, desiredQuantity: 5, productName: 'Chair' }),
    ).toBe('You requested 5 Chair, but only 2 are available in stock.');
  });

  test('the minimum warning names the minimum and the missing quantity', () => {
    expect(
      getShopWarningMinimumQty({ productName: 'Chair', minQuantity: 3, missingQuantity: 2 }),
    ).toBe('Chair requires a minimum of 3; please add 2 more to your cart.');
  });

  test('_show_line_in_cart hides combo items and non product lines', () => {
    expect(showLineInCart({ isProductLine: true })).toBe(true);
    expect(showLineInCart({ isProductLine: true, comboItemId: 4 })).toBe(false);
    expect(showLineInCart({ isProductLine: false })).toBe(false);
  });
});
