// Odoo 20 source: sale_loyalty/models/sale_order.py:38-91 (reward total,
// loyalty display data and gift card count); sale_loyalty/tests/test_loyalty.py
// :1395-1432 (gift card count) and :1492-1522 (reward amount helper).
import { describe, expect, test } from 'bun:test';

import {
  buildLoyaltyExtraTotalGroup,
  computeGiftCardCounts,
  computeLoyaltyData,
  computeRewardAmount,
} from '../index';

describe('computeRewardAmount (_compute_reward_total, sale_order.py:38-49)', () => {
  test('discount rewards add their subtotal, non-reward lines are ignored', () => {
    expect(
      computeRewardAmount([
        { rewardType: null, priceSubtotal: 100, productListPrice: 0, productUomQty: 1 },
        { rewardType: 'discount', priceSubtotal: 12.5, productListPrice: 0, productUomQty: 1 },
      ]),
    ).toBe(12.5);
  });

  test('free product rewards remove the list price of the offered quantity', () => {
    expect(
      computeRewardAmount([
        { rewardType: 'discount', priceSubtotal: 8, productListPrice: 0, productUomQty: 1 },
        { rewardType: 'product', priceSubtotal: 0, productListPrice: 5, productUomQty: 2 },
      ]),
    ).toBe(-2);
  });
});

describe('computeLoyaltyData (_get_loyalty_data, sale_order.py:162-187)', () => {
  const base = {
    state: 'sale',
    originId: 4n,
    historyGroup: { issued: 10, cost: 3 },
    couponPointNames: ['Stars'],
    fallbackPointName: 'Points',
  };

  test('a confirmed stored order with history returns the grouped totals', () => {
    expect(computeLoyaltyData(base)).toEqual({ pointName: 'Stars', issued: 10, cost: 3 });
  });

  test('a quotation, a new order or no history has no data', () => {
    expect(computeLoyaltyData({ ...base, state: 'draft' })).toBeNull();
    expect(computeLoyaltyData({ ...base, originId: null })).toBeNull();
    expect(computeLoyaltyData({ ...base, historyGroup: null })).toBeNull();
  });

  test('several coupons fall back to the generic point name', () => {
    expect(computeLoyaltyData({ ...base, couponPointNames: ['Stars', 'Gems'] })?.pointName).toBe(
      'Points',
    );
  });
});

describe('buildLoyaltyExtraTotalGroup (_compute_extra_total_fields, sale_order.py:51-80)', () => {
  test('the loyalty group shows issued then used points as non-monetary', () => {
    expect(buildLoyaltyExtraTotalGroup({ pointName: 'Stars', issued: 10, cost: 3 })).toEqual({
      sequence: 3,
      name: 'loyalty',
      lines: [
        { label: 'Stars Issued', value: 10, isNotMonetary: true },
        { label: 'Stars Used', value: 3, isNotMonetary: true },
      ],
    });
  });
});

describe('computeGiftCardCounts (_compute_gift_card_count, sale_order.py:82-91)', () => {
  test('the grouped count per order, zero when absent', () => {
    const counts = computeGiftCardCounts([1n, 2n, 3n], [[2n, 4]]);
    expect(counts.get(1n)).toBe(0);
    expect(counts.get(2n)).toBe(4);
    expect(counts.get(3n)).toBe(0);
  });
});
