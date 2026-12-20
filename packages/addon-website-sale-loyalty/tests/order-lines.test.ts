import { describe, expect, test } from 'bun:test';

import {
  APPLIED_REWARDS_CHANGED_WARNING,
  collectDisabledAutoRewards,
  computeCartQuantity,
  filterCartFindProductLines,
  getAppliedCouponCodes,
  getCartTaxesAndPricesResult,
  getFreeShippingLines,
  getLineHeader,
  getNoEffectOnThresholdLines,
  getNonDeliveryLines,
  getOrderTrackingInfo,
  getOrderTrackingLines,
  isReorderAllowed,
  isSellable,
  shouldMarkRewardLineDeleted,
  shouldShowStrikethroughPrice,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order_line.py
// and models/sale_order.py.

describe('sale order line decisions (sale_order_line.py:11-42)', () => {
  test('reward lines are their own header', () => {
    expect(getLineHeader({ isRewardLine: true, name: 'Free carpet' }, 'Carpet')).toBe(
      'Free carpet',
    );
    expect(getLineHeader({ isRewardLine: false, name: 'Carpet' }, 'Carpet (2 kg)')).toBe(
      'Carpet (2 kg)',
    );
  });

  test('reward lines are never reorderable', () => {
    expect(isReorderAllowed({ rewardId: 4 }, true)).toBe(false);
    expect(isReorderAllowed({ rewardId: null }, true)).toBe(true);
    expect(isReorderAllowed({ rewardId: null }, false)).toBe(false);
  });

  test('the strikethrough price is hidden on reward lines', () => {
    expect(shouldShowStrikethroughPrice({ isRewardLine: true }, true)).toBe(false);
    expect(shouldShowStrikethroughPrice({ isRewardLine: false }, true)).toBe(true);
    expect(shouldShowStrikethroughPrice({ isRewardLine: false }, false)).toBe(false);
  });

  test('only free-product reward lines stay sellable', () => {
    expect(isSellable({ isRewardLine: true, rewardType: 'product' }, true)).toBe(true);
    expect(isSellable({ isRewardLine: true, rewardType: 'discount' }, true)).toBe(false);
    expect(isSellable({ isRewardLine: true, rewardType: 'shipping' }, true)).toBe(false);
    expect(isSellable({ isRewardLine: false, rewardType: null }, true)).toBe(true);
    expect(isSellable({ isRewardLine: false, rewardType: null }, false)).toBe(false);
  });
});

describe('collectDisabledAutoRewards (sale_order_line.py:20-28)', () => {
  test('reward ids are grouped per order without duplicates', () => {
    const result = collectDisabledAutoRewards([
      { orderId: 1, rewardId: 5 },
      { orderId: 1, rewardId: 5 },
      { orderId: 1, rewardId: 6 },
      { orderId: 2, rewardId: 7 },
      { orderId: 1, rewardId: null },
    ]);
    expect([...result]).toEqual([
      [1, [5, 6]],
      [2, [7]],
    ]);
  });
});

describe('shouldMarkRewardLineDeleted (sale_order.py:186-191)', () => {
  test('a reward line removed with its quantity is flagged', () => {
    expect(shouldMarkRewardLineDeleted({ quantity: 0, couponId: 1, rewardId: 2 })).toBe(true);
    expect(shouldMarkRewardLineDeleted({ quantity: -1, couponId: 1, rewardId: 2 })).toBe(true);
  });

  test('a kept line or a plain line is not flagged', () => {
    expect(shouldMarkRewardLineDeleted({ quantity: 1, couponId: 1, rewardId: 2 })).toBe(false);
    expect(shouldMarkRewardLineDeleted({ quantity: 0, couponId: null, rewardId: 2 })).toBe(false);
    expect(shouldMarkRewardLineDeleted({ quantity: 0, couponId: 1, rewardId: null })).toBe(false);
  });
});

describe('delivery and tracking line helpers (sale_order.py:200-228)', () => {
  const shipping = { id: 1, rewardType: 'shipping' };
  const discount = { id: 2, rewardType: 'discount' };
  const gift = { id: 3, rewardType: 'product' };
  const plain = { id: 4, rewardType: null };

  test('free shipping lines are the shipping rewards', () => {
    expect(getFreeShippingLines([shipping, discount, gift, plain])).toEqual([shipping]);
  });

  test('non-delivery lines exclude the free shipping lines', () => {
    expect(getNonDeliveryLines([shipping, discount, gift], [shipping])).toEqual([discount, gift]);
  });

  test('donation lines are added to the threshold lines without duplicates', () => {
    const base = [{ id: 1 }, { id: 2 }];
    expect(getNoEffectOnThresholdLines(base, [{ id: 2 }, { id: 3 }])).toEqual([
      { id: 1 },
      { id: 2 },
      { id: 3 },
    ]);
  });

  test('tracking lines skip reward lines', () => {
    expect(
      getOrderTrackingLines([
        { id: 1, isRewardLine: false },
        { id: 2, isRewardLine: true },
      ]),
    ).toEqual([{ id: 1, isRewardLine: false }]);
  });

  test('applied coupon codes are deduplicated by coupon and joined', () => {
    expect(
      getAppliedCouponCodes([
        { couponId: 2, couponCode: 'B' },
        { couponId: 1, couponCode: 'A' },
        { couponId: 2, couponCode: 'B' },
      ]),
    ).toBe('B,A');
    expect(getAppliedCouponCodes([])).toBe('');
  });

  test('tracking info carries the coupon codes only when present', () => {
    expect(getOrderTrackingInfo({ step: 'cart' }, '')).toEqual({ step: 'cart' });
    expect(getOrderTrackingInfo({ step: 'cart' }, 'B,A')).toEqual({
      step: 'cart',
      coupon: 'B,A',
    });
  });
});

describe('cart helpers (sale_order.py:156-160, 295-315)', () => {
  test('cart quantity drops the truncated reward quantities', () => {
    expect(computeCartQuantity(5, [{ productUomQty: 1 }, { productUomQty: 1.5 }])).toBe(3);
    expect(computeCartQuantity(2, [])).toBe(2);
  });

  test('cart add logic ignores reward lines', () => {
    expect(
      filterCartFindProductLines([
        { id: 1, isRewardLine: false },
        { id: 2, isRewardLine: true },
      ]),
    ).toEqual([{ id: 1, isRewardLine: false }]);
  });

  test('a changed automatic reward forces a cart review', () => {
    expect(getCartTaxesAndPricesResult(true, false)).toEqual({
      changed: true,
      warning: APPLIED_REWARDS_CHANGED_WARNING,
    });
    expect(getCartTaxesAndPricesResult(false, true)).toEqual({
      changed: true,
      warning: null,
    });
    expect(getCartTaxesAndPricesResult(false, false)).toEqual({
      changed: false,
      warning: null,
    });
  });
});
