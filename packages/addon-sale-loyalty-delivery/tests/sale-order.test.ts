// Odoo 20 source: odoo-old/addons/sale_loyalty_delivery/models/sale_order.py:12-75.
// Odoo cases: sale_loyalty_delivery/tests/test_free_shipping_reward.py
// (test_shipping_cost_numbers:223-322, test_free_shipping_reward_last_line:324-355,
// test_discount_reward_claimable_when_shipping_reward_already_claimed_from_same_coupon:500-532)
// and tests/test_loyalty_delivery.py (test_delivery_cost_gift_card:58-94).
import { describe, expect, test } from 'bun:test';

import {
  buildFreeShippingRewardLine,
  clearCommand,
  computeAmountTotalWithoutDelivery,
  filterClaimableRewards,
  getNoEffectOnThresholdLines,
  linkCommand,
  selectRewardLineValues,
  type CouponOrderLine,
  type FreeShippingRewardLineInput,
} from '../index';

describe('computeAmountTotalWithoutDelivery (_compute_amount_total_without_delivery, sale_order.py:12-20)', () => {
  test('subtracts gift card and eWallet coupon lines only', () => {
    const lines: readonly CouponOrderLine[] = [
      { couponProgramType: null, priceUnit: 200 },
      { couponProgramType: 'gift_card', priceUnit: -200 },
      { couponProgramType: 'ewallet', priceUnit: -50 },
      { couponProgramType: 'coupons', priceUnit: -10 },
    ];
    expect(computeAmountTotalWithoutDelivery(200, lines)).toBe(450);
  });

  test('keeps the base amount with no coupon lines', () => {
    expect(computeAmountTotalWithoutDelivery(200, [])).toBe(200);
  });
});

describe('getNoEffectOnThresholdLines (_get_no_effect_on_threshold_lines, sale_order.py:24-28)', () => {
  const line = (
    id: number,
    isDelivery: boolean,
    rewardType: string | null,
    priceTotal: number,
  ) => ({
    id,
    isDelivery,
    rewardType,
    priceTotal,
  });

  test('excludes the delivery line (shipping 20 + 15% tax = 23) from the threshold', () => {
    // test_shipping_cost_numbers:277-280
    const lines = [line(1, false, null, 872.73), line(2, true, null, 23)];
    const noEffect = getNoEffectOnThresholdLines([], lines);
    expect(noEffect.map((l) => l.id)).toEqual([2]);
    expect(noEffect.reduce((sum, l) => sum + l.priceTotal, 0)).toBe(23);
  });

  test('includes the free shipping reward line so delivery and reimbursement cancel out', () => {
    // test_shipping_cost_numbers:291-293, 300-302
    const lines = [
      line(1, false, null, 872.73),
      line(2, true, null, 23),
      line(3, false, 'shipping', -23),
      line(4, false, 'product', -320),
    ];
    const noEffect = getNoEffectOnThresholdLines([], lines);
    expect(noEffect.map((l) => l.id)).toEqual([2, 3]);
    expect(noEffect.reduce((sum, l) => sum + l.priceTotal, 0)).toBe(0);
  });
});

describe('buildFreeShippingRewardLine (_get_reward_values_free_shipping, sale_order.py:30-55)', () => {
  const baseInput: FreeShippingRewardLineInput = {
    orderId: 42n,
    reward: {
      id: 9n,
      description: 'Free shipping',
      requiredPoints: 100,
      clearWallet: false,
      discountMaxAmount: null,
      discountLineProductId: 3n,
    },
    couponId: 5n,
    realPointsForCoupon: 250,
    deliveryLine: { priceUnit: 20, taxIds: [11n, 12n] },
    nonRewardLineSequences: [1, 5, 3],
  };

  test('builds the negative reward line with mapped taxes and last sequence', () => {
    expect(buildFreeShippingRewardLine(baseInput)).toEqual({
      name: 'Free Shipping - Free shipping',
      reward_id: 9n,
      coupon_id: 5n,
      points_cost: 100,
      product_id: 3n,
      price_unit: -20,
      product_uom_qty: 1,
      order_id: 42n,
      is_reward_line: true,
      sequence: 6,
      tax_ids: [clearCommand(), linkCommand(11n), linkCommand(12n)],
    });
  });

  test('uses the real coupon points when clear_wallet is set', () => {
    expect(
      buildFreeShippingRewardLine({
        ...baseInput,
        reward: { ...baseInput.reward, clearWallet: true },
      }).points_cost,
    ).toBe(250);
  });

  test('caps the discount with discount_max_amount', () => {
    expect(
      buildFreeShippingRewardLine({
        ...baseInput,
        reward: { ...baseInput.reward, discountMaxAmount: 12.5 },
      }).price_unit,
    ).toBe(-12.5);
  });

  test('uses sequence 1 and price 0 when the order has no delivery or other lines', () => {
    // test_free_shipping_reward_last_line:324-355
    expect(
      buildFreeShippingRewardLine({
        ...baseInput,
        deliveryLine: null,
        nonRewardLineSequences: [],
      }),
    ).toEqual({
      name: 'Free Shipping - Free shipping',
      reward_id: 9n,
      coupon_id: 5n,
      points_cost: 100,
      product_id: 3n,
      price_unit: -0,
      product_uom_qty: 1,
      order_id: 42n,
      is_reward_line: true,
      sequence: 1,
      tax_ids: [clearCommand()],
    });
  });
});

describe('selectRewardLineValues (_get_reward_line_values, sale_order.py:57-63)', () => {
  test('routes shipping rewards to the shipping line builder', () => {
    expect(
      selectRewardLineValues({
        rewardType: 'shipping',
        buildShippingLineValues: () => 'shipping',
        buildBaseLineValues: () => 'base',
      }),
    ).toBe('shipping');
  });

  test('routes other rewards to super()', () => {
    expect(
      selectRewardLineValues({
        rewardType: 'discount',
        buildShippingLineValues: () => 'shipping',
        buildBaseLineValues: () => 'base',
      }),
    ).toBe('base');
  });
});

describe('filterClaimableRewards (_get_claimable_rewards, sale_order.py:65-75)', () => {
  test('keeps non-shipping rewards on the same coupon after shipping was claimed', () => {
    // test_discount_reward_claimable_when_shipping_reward_already_claimed_from_same_coupon:500-532
    const coupon = 7n;
    const shipping = { id: 1, rewardType: 'shipping' };
    const discount = { id: 2, rewardType: 'discount' };
    const result = filterClaimableRewards(['shipping'], new Map([[coupon, [shipping, discount]]]));
    expect(result.get(coupon)).toEqual([discount]);
  });

  test('drops coupons with no remaining claimable rewards', () => {
    const coupon = 7n;
    const result = filterClaimableRewards(
      ['discount', 'shipping'],
      new Map([[coupon, [{ id: 1, rewardType: 'shipping' }]]]),
    );
    expect(result.size).toBe(0);
  });

  test('leaves all rewards claimable when no shipping reward was claimed', () => {
    const rewards = [
      { id: 1, rewardType: 'shipping' },
      { id: 2, rewardType: 'discount' },
    ];
    const result = filterClaimableRewards(['discount'], new Map([[7n, rewards]]));
    expect(result.get(7n)).toEqual(rewards);
  });
});
