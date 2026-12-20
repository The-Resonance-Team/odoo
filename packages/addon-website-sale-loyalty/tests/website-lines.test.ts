import { describe, expect, test } from 'bun:test';

import { mergeWebsiteRewardLines, type WebsiteRewardLine } from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py
// _compute_website_order_line (103-154).

function line(overrides: Partial<WebsiteRewardLine> & { id: number }): WebsiteRewardLine {
  return {
    orderId: 1,
    rewardId: 10,
    rewardType: 'discount',
    couponId: 20,
    rewardIdentifierCode: 'code',
    productId: 100,
    productUomId: 1,
    name: 'Discount 10%',
    nameShort: '10%',
    priceUnit: 0,
    priceSubtotal: 0,
    priceTotal: 0,
    ...overrides,
  };
}

describe('mergeWebsiteRewardLines (sale_order.py:103-154)', () => {
  test('discount lines of a same reward, coupon and identifier are merged', () => {
    const merged = mergeWebsiteRewardLines([
      line({ id: 1, priceUnit: -15, priceSubtotal: -15, priceTotal: -15 }),
      line({ id: 2, priceUnit: -11.5, priceSubtotal: -11.5, priceTotal: -11.5 }),
      line({ id: 3, priceUnit: -10, priceSubtotal: -10, priceTotal: -10 }),
    ]);
    expect(merged).toEqual([
      {
        productId: 100,
        taxIds: false,
        priceUnit: -36.5,
        priceSubtotal: -36.5,
        priceTotal: -36.5,
        discount: 0,
        name: '10%',
        productUomQty: 1,
        productUomId: 1,
        orderId: 1,
        isRewardLine: true,
        couponId: 20,
        rewardId: 10,
      },
    ]);
  });

  test('a different identifier is a different group', () => {
    const merged = mergeWebsiteRewardLines([
      line({ id: 1, rewardIdentifierCode: 'a', priceSubtotal: 4 }),
      line({ id: 2, rewardIdentifierCode: 'b', priceSubtotal: 6 }),
    ]);
    expect(merged.map((entry) => entry.priceSubtotal)).toEqual([4, 6]);
  });

  test('only discount rewards are merged', () => {
    expect(
      mergeWebsiteRewardLines([
        line({ id: 1, rewardType: 'product', name: 'Free carpet', nameShort: 'Carpet' }),
      ]),
    ).toEqual([]);
  });

  test('lines without a coupon or reward are ignored', () => {
    expect(
      mergeWebsiteRewardLines([line({ id: 1, couponId: null }), line({ id: 2, rewardId: null })]),
    ).toEqual([]);
  });

  test('a repeated line id counts once', () => {
    const merged = mergeWebsiteRewardLines([
      line({ id: 1, priceSubtotal: 5 }),
      line({ id: 1, priceSubtotal: 5 }),
    ]);
    expect(merged[0].priceSubtotal).toBe(5);
  });
});
