// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_ribbon.py:106-140
// odoo-old/addons/website_sale/models/product_template.py:1833-1860
import { describe, expect, test } from 'bun:test';

import { getRibbonCssClasses, isRibbonApplicableFor, selectRibbon } from '../index';

import type { ProductRibbonFacts } from '../index';

const today = new Date('2026-12-20T12:00:00Z');

function ribbon(overrides: Partial<ProductRibbonFacts> = {}): ProductRibbonFacts {
  return {
    id: 1,
    assign: 'manual',
    newPeriod: 30,
    style: 'ribbon',
    position: 'left',
    ...overrides,
  };
}

describe('_get_css_classes (product_ribbon.py:106-125)', () => {
  test('ribbon style with left position', () => {
    expect(getRibbonCssClasses(ribbon())).toBe('o_wsale_ribbon o_left');
  });

  test('badge style with right position', () => {
    expect(getRibbonCssClasses(ribbon({ style: 'tag', position: 'right' }))).toBe(
      'o_wsale_badge o_right',
    );
  });
});

describe('_is_applicable_for (product_ribbon.py:127-170)', () => {
  test('a sale ribbon applies when the shop base price is above the reduced price', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'sale' }),
        undefined,
        { basePrice: 120, priceReduce: 100 },
        today,
      ),
    ).toBe(true);
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'sale' }),
        undefined,
        { basePrice: 100, priceReduce: 100 },
        today,
      ),
    ).toBe(false);
  });

  test('a sale ribbon applies when the comparison list price is above the price', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'sale' }),
        undefined,
        { compareListPrice: 80, price: 70 },
        today,
      ),
    ).toBe(true);
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'sale' }),
        undefined,
        { compareListPrice: 70, price: 70 },
        today,
      ),
    ).toBe(false);
  });

  test('a sale ribbon applies on a discounted price flag', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'sale' }),
        undefined,
        { hasDiscountedPrice: true },
        today,
      ),
    ).toBe(true);
  });

  test('an empty price data never applies a sale ribbon', () => {
    expect(isRibbonApplicableFor(ribbon({ assign: 'sale' }), undefined, {}, today)).toBe(false);
    expect(isRibbonApplicableFor(ribbon({ assign: 'sale' }), undefined, undefined, today)).toBe(
      false,
    );
  });

  test('a new ribbon applies inside the new period', () => {
    const product = { publishDate: new Date('2026-12-10T12:00:00Z'), isSoldOut: false };
    expect(
      isRibbonApplicableFor(ribbon({ assign: 'new', newPeriod: 30 }), product, undefined, today),
    ).toBe(true);
    expect(
      isRibbonApplicableFor(ribbon({ assign: 'new', newPeriod: 5 }), product, undefined, today),
    ).toBe(false);
  });

  test('a new ribbon without publish date does not apply', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'new' }),
        { publishDate: false, isSoldOut: false },
        undefined,
        today,
      ),
    ).toBe(false);
  });

  test('an out-of-stock ribbon applies on a sold-out product', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'out_of_stock' }),
        { isSoldOut: true },
        undefined,
        today,
      ),
    ).toBe(true);
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'out_of_stock' }),
        { isSoldOut: false },
        undefined,
        today,
      ),
    ).toBe(false);
  });

  test('a manual ribbon is never applied automatically', () => {
    expect(
      isRibbonApplicableFor(
        ribbon({ assign: 'manual' }),
        { publishDate: today, isSoldOut: true },
        { hasDiscountedPrice: true },
        today,
      ),
    ).toBe(false);
  });
});

describe('_get_ribbon (product_template.py:1833-1860)', () => {
  test('the variant ribbon wins over the template ribbon', () => {
    expect(
      selectRibbon({
        variantRibbonId: 5,
        templateRibbonId: 6,
        autoAssignRibbons: [],
        today,
      }),
    ).toBe(5);
  });

  test('the template ribbon wins over automatic ribbons', () => {
    expect(
      selectRibbon({
        templateRibbonId: 6,
        autoAssignRibbons: [ribbon({ id: 1, assign: 'sale' })],
        priceData: { hasDiscountedPrice: true },
        today,
      }),
    ).toBe(6);
  });

  test('the first applicable automatic ribbon is selected', () => {
    expect(
      selectRibbon({
        autoAssignRibbons: [
          ribbon({ id: 1, assign: 'new', newPeriod: 1 }),
          ribbon({ id: 2, assign: 'sale' }),
          ribbon({ id: 3, assign: 'out_of_stock' }),
        ],
        product: { publishDate: false, isSoldOut: true },
        priceData: { hasDiscountedPrice: true },
        today,
      }),
    ).toBe(2);
  });

  test('no ribbon applies when nothing matches', () => {
    expect(
      selectRibbon({ autoAssignRibbons: [ribbon({ assign: 'sale' })], today }),
    ).toBeUndefined();
  });
});
