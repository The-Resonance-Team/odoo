import { describe, expect, test } from 'bun:test';

import type { RewardDescriptionInput } from '../index';
import {
  checkRewardProductIdNoCombo,
  computeDescription,
  computeIsGlobalDiscount,
  computeMultiProduct,
  computeRewardDisplayName,
  computeRewardProductUomId,
  computeUserHasDebug,
  getDiscountModeSelect,
  validateRewardConstraints,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_reward.py.

function description(overrides: Partial<RewardDescriptionInput>): string {
  return computeDescription({
    programType: 'promotion',
    rewardType: 'discount',
    rewardProductDisplayNames: [],
    rewardProductDisplayName: '',
    currency: { symbol: '$', position: 'after' },
    discount: 10,
    discountMode: 'percent',
    discountApplicability: 'order',
    discountMaxAmount: 0,
    specificProductAvailableCount: 0,
    specificProductDisplayName: '',
    ...overrides,
  });
}

describe('_compute_description (loyalty_reward.py:255-328)', () => {
  test('gift card and eWallet programs win over the reward type', () => {
    expect(description({ programType: 'gift_card' })).toBe('Gift Card');
    expect(description({ programType: 'ewallet', rewardType: 'product' })).toBe('eWallet');
  });

  test('product rewards name zero, one or many products', () => {
    expect(description({ rewardType: 'product' })).toBe('Free Product');
    expect(
      description({
        rewardType: 'product',
        rewardProductDisplayNames: ['Test Product'],
        rewardProductDisplayName: 'Test Product',
      }),
    ).toBe('Free Product - Test Product');
    // test_loyalty.py test_card_description_on_tag_change
    expect(
      description({
        rewardType: 'product',
        rewardProductDisplayNames: ['Test Product', 'Test Product 2'],
        rewardProductDisplayName: 'Test Product',
      }),
    ).toBe('Free Product - [Test Product, Test Product 2]');
  });

  test('discount rewards state the amount, mode and applicability', () => {
    expect(description({})).toBe('10% on your order');
    expect(description({ discount: 12.5 })).toBe('12.5% on your order');
    expect(
      description({ discountMode: 'per_order', currency: { symbol: '$', position: 'before' } }),
    ).toBe('$ 10 on your order');
    expect(
      description({
        discountMode: 'per_point',
        discountApplicability: 'cheapest',
        currency: { symbol: '€', position: 'after' },
      }),
    ).toBe('10 € per point on the cheapest product');
  });

  test('specific applicability names the single available product', () => {
    expect(
      description({
        discountApplicability: 'specific',
        specificProductAvailableCount: 1,
        specificProductDisplayName: 'Only One',
      }),
    ).toBe('10% on Only One');
    expect(description({ discountApplicability: 'specific' })).toBe('10% on specific products');
  });

  test('the max amount is appended when set', () => {
    expect(
      description({
        discountMode: 'per_order',
        discountMaxAmount: 5,
        currency: { symbol: '$', position: 'before' },
      }),
    ).toBe('$ 10 on your order (Max $ 5)');
  });

  test('%g keeps six significant digits and strips zeros', () => {
    expect(description({ discount: 1234567 })).toBe('1.23457e+06% on your order');
    expect(description({ discount: 0.00001 })).toBe('1e-05% on your order');
    expect(description({ discount: 0 })).toBe('0% on your order');
  });
});

describe('_compute_multi_product (loyalty_reward.py:233-243)', () => {
  test('the product and the non-combo tag products are unioned in order', () => {
    expect(
      computeMultiProduct({
        rewardType: 'product',
        rewardProductId: 1n,
        tagProducts: [
          { id: 2n, type: 'consu' },
          { id: 3n, type: 'combo' },
          { id: 1n, type: 'consu' },
        ],
      }),
    ).toEqual({ multiProduct: true, rewardProductIds: [1n, 2n] });
  });
  test('one product is not multi and a discount exposes none', () => {
    expect(
      computeMultiProduct({ rewardType: 'product', rewardProductId: 1n, tagProducts: [] }),
    ).toEqual({ multiProduct: false, rewardProductIds: [1n] });
    expect(
      computeMultiProduct({
        rewardType: 'discount',
        rewardProductId: 1n,
        tagProducts: [{ id: 2n, type: 'consu' }],
      }),
    ).toEqual({ multiProduct: false, rewardProductIds: [] });
  });
});

describe('_compute_is_global_discount (loyalty_reward.py:329-337)', () => {
  test('only order-wide per-order or percent discounts are global', () => {
    expect(
      computeIsGlobalDiscount({
        rewardType: 'discount',
        discountApplicability: 'order',
        discountMode: 'percent',
      }),
    ).toBe(true);
    expect(
      computeIsGlobalDiscount({
        rewardType: 'discount',
        discountApplicability: 'order',
        discountMode: 'per_point',
      }),
    ).toBe(false);
    expect(
      computeIsGlobalDiscount({
        rewardType: 'product',
        discountApplicability: 'order',
        discountMode: 'percent',
      }),
    ).toBe(false);
  });
});

describe('small reward helpers', () => {
  test('discount mode selection carries the currency symbol', () => {
    expect(getDiscountModeSelect('$')).toEqual([
      ['percent', '%'],
      ['per_order', '$'],
      ['per_point', '$ per point'],
    ]);
  });
  test('display name, uom, debug flag', () => {
    expect(computeRewardDisplayName('Program', 'Reward')).toBe('Program - Reward');
    expect(computeRewardProductUomId([false, 4n, 5n])).toBe(4n);
    expect(computeRewardProductUomId([])).toBeNull();
    expect(computeUserHasDebug(true)).toBe(true);
  });
  test('a combo reward product is refused', () => {
    expect(checkRewardProductIdNoCombo(['consu', 'combo'])).toBe(
      'A reward product can\'t be of type "combo".',
    );
    expect(checkRewardProductIdNoCombo(['consu'])).toBeNull();
  });
});

describe('reward SQL constraints (loyalty_reward.py:138-148)', () => {
  test('required points and the type-specific amount must be positive', () => {
    expect(
      validateRewardConstraints({
        rewardType: 'discount',
        requiredPoints: 0,
        rewardProductQty: 1,
        discount: 0,
      }),
    ).toEqual([
      'The required points for a reward must be strictly positive.',
      'The discount must be strictly positive.',
    ]);
    expect(
      validateRewardConstraints({
        rewardType: 'product',
        requiredPoints: 1,
        rewardProductQty: 0,
        discount: 10,
      }),
    ).toEqual(['The reward product quantity must be strictly positive.']);
    expect(
      validateRewardConstraints({
        rewardType: 'product',
        requiredPoints: 1,
        rewardProductQty: 1,
        discount: 0,
      }),
    ).toEqual([]);
  });
});
