// Odoo 20 source: sale_loyalty/models/sale_order.py:342-380 (product reward),
// :656-798 (discount reward values), :1018-1084 (best global discount and
// discount amount); sale_loyalty/tests/test_loyalty.py:401-469 (maximum amount
// on a specific product) and :1140-1181 (points cost of a 100% discount);
// sale_loyalty/tests/test_program_with_code_operations.py:526-693 (best global
// reward).
import { describe, expect, test } from 'bun:test';

import {
  computeDiscountAmount,
  computeDiscountFactor,
  computeMaxDiscount,
  computePointCost,
  computeProductReward,
  computeRewardSequence,
  isBestGlobalDiscountAlreadyApplied,
} from '../index';

describe('computeDiscountAmount (_get_discount_amount, sale_order.py:1071-1084)', () => {
  test('per_order converts, percent scales the discountable, per_point has none', () => {
    expect(computeDiscountAmount({ discountMode: 'per_order', convertedAmount: 25 }, 200)).toBe(25);
    expect(computeDiscountAmount({ discountMode: 'percent', discount: 10 }, 200)).toBe(20);
    expect(computeDiscountAmount({ discountMode: 'per_point' }, 200)).toBeNull();
  });
});

describe('isBestGlobalDiscountAlreadyApplied (_best_global_discount_already_applied, sale_order.py:1018-1069)', () => {
  const current = { id: 1n, discount: { discountMode: 'percent' as const, discount: 10 } };

  test('the same reward is always the best', () => {
    expect(
      isBestGlobalDiscountAlreadyApplied({
        current,
        next: current,
        discountable: 100,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });

  test('a bigger next discount wins', () => {
    // test_reapply_multiple_global_rewards_when_new_discount_greater
    // (test_program_with_code_operations.py:526-576): 10% then 20% on 105.
    expect(
      isBestGlobalDiscountAlreadyApplied({
        current,
        next: { id: 2n, discount: { discountMode: 'percent', discount: 20 } },
        discountable: 105,
        currencyRounding: 0.01,
      }),
    ).toBe(false);
    expect(
      isBestGlobalDiscountAlreadyApplied({
        current: { id: 2n, discount: { discountMode: 'percent', discount: 20 } },
        next: current,
        discountable: 105,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });

  test('when both exceed the discountable amount the smaller one is better', () => {
    const big = { id: 1n, discount: { discountMode: 'per_order' as const, convertedAmount: 50 } };
    const small = { id: 2n, discount: { discountMode: 'per_order' as const, convertedAmount: 10 } };
    expect(
      isBestGlobalDiscountAlreadyApplied({
        current: big,
        next: small,
        discountable: 5,
        currencyRounding: 0.01,
      }),
    ).toBe(false);
    expect(
      isBestGlobalDiscountAlreadyApplied({
        current: small,
        next: big,
        discountable: 5,
        currencyRounding: 0.01,
      }),
    ).toBe(true);
  });
});

describe('computeMaxDiscount (_get_reward_values_discount, sale_order.py:698-712)', () => {
  // test_discount_max_amount_on_specific_product (test_loyalty.py:401-469):
  // 10% specific discount with a 9 maximum on a 100 product with 20% tax.
  const base = {
    convertedMaxAmount: 9,
    discountMode: 'percent',
    discount: 10,
    discountable: 120,
  };

  test('the maximum amount caps the percentage', () => {
    expect(computeMaxDiscount({ ...base, orderAmountTotal: 120 })).toBe(9);
  });

  test('the order total caps the maximum amount', () => {
    expect(computeMaxDiscount({ ...base, orderAmountTotal: 96 })).toBe(9);
    expect(computeMaxDiscount({ ...base, orderAmountTotal: 6 })).toBe(6);
  });

  test('the percentage caps when under both', () => {
    expect(computeMaxDiscount({ ...base, orderAmountTotal: 54, discountable: 60 })).toBe(6);
  });

  test('a zero maximum amount means no maximum', () => {
    expect(computeMaxDiscount({ ...base, convertedMaxAmount: 0, orderAmountTotal: 120 })).toBe(12);
  });

  test('per_point and per_order use their converted amounts', () => {
    expect(
      computeMaxDiscount({
        ...base,
        discountMode: 'per_point',
        orderAmountTotal: 500,
        convertedMaxAmount: 0,
        convertedPerPointAmount: 30,
      }),
    ).toBe(30);
    expect(
      computeMaxDiscount({
        ...base,
        discountMode: 'per_order',
        orderAmountTotal: 500,
        convertedMaxAmount: 0,
        convertedPerOrderAmount: 50,
      }),
    ).toBe(50);
  });
});

describe('computeDiscountFactor (_get_reward_values_discount)', () => {
  test('the share of the discountable amount, capped at one', () => {
    expect(computeDiscountFactor(9, 120)).toBe(0.075);
    expect(computeDiscountFactor(200, 100)).toBe(1);
    expect(computeDiscountFactor(10, 0)).toBe(1);
  });
});

describe('computePointCost (_get_reward_values_discount, sale_order.py:715-724)', () => {
  test('a cleared wallet costs all its points', () => {
    expect(
      computePointCost({
        requiredPoints: 3,
        clearWallet: true,
        realPoints: 10,
        discountMode: 'per_point',
        convertedDiscount: 9,
        discount: 1,
        couponRounding: 0.01,
      }),
    ).toBe(10);
  });

  test('per_point costs the converted discount divided by the discount', () => {
    // test_loyalty.py:125-131: 9 points for a 1.5 per-point discount.
    expect(
      computePointCost({
        requiredPoints: 3,
        clearWallet: false,
        realPoints: 10,
        discountMode: 'per_point',
        convertedDiscount: 13.5,
        discount: 1.5,
        couponRounding: 0.01,
      }),
    ).toBe(9);
  });

  test('other modes cost the required points', () => {
    expect(
      computePointCost({
        requiredPoints: 3,
        clearWallet: false,
        realPoints: 10,
        discountMode: 'percent',
        convertedDiscount: 9,
        discount: 1,
        couponRounding: 0.01,
      }),
    ).toBe(3);
  });
});

describe('computeProductReward (_get_reward_values_product, sale_order.py:342-380)', () => {
  test('a whole number of required points claims rewards', () => {
    expect(
      computeProductReward({
        points: 10,
        requiredPoints: 3,
        clearWallet: false,
        rewardProductQty: 2,
      }),
    ).toEqual({ claimableCount: 3, cost: 9, productUomQty: 6 });
  });

  test('a cleared wallet claims exactly one', () => {
    expect(
      computeProductReward({
        points: 10,
        requiredPoints: 3,
        clearWallet: true,
        rewardProductQty: 2,
      }),
    ).toEqual({ claimableCount: 1, cost: 10, productUomQty: 2 });
  });
});

describe('computeRewardSequence (_get_reward_values_*, sale_order.py:371-374, :684-691)', () => {
  test('after the last non-reward line, default ten', () => {
    expect(computeRewardSequence([])).toBe(11);
    expect(computeRewardSequence([1, 25])).toBe(26);
  });
});
