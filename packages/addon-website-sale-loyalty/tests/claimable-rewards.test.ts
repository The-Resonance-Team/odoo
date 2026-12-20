import { describe, expect, test } from 'bun:test';

import {
  buildClaimableCardsDomain,
  collectShowableRewards,
  isRewardShowable,
  type ClaimableRewardFacts,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py
// _get_claimable_and_showable_rewards (252-293).

describe('buildClaimableCardsDomain (sale_order.py:252-293)', () => {
  test('the card domain follows partner, program, trigger and expiration rules', () => {
    expect(
      buildClaimableCardsDomain({
        partnerId: 7,
        programDomain: [['active', '=', true]],
        today: '2026-01-15',
      }),
    ).toEqual([
      ['partner_id', '=', 7],
      ['program_id', 'any', [['active', '=', true]]],
      '|',
      ['program_id.trigger', '=', 'with_code'],
      '&',
      ['program_id.trigger', '=', 'auto'],
      ['program_id.applies_on', '=', 'future'],
      '|',
      ['expiration_date', '=', false],
      ['expiration_date', '>=', '2026-01-15'],
      '|',
      ['program_id.applies_on', '!=', 'future'],
      ['points', '>', 0],
    ]);
  });
});

describe('isRewardShowable (sale_order.py:252-293)', () => {
  const base = {
    points: 5,
    requiredPoints: 3,
    rewardType: 'discount',
    isGlobalDiscount: false,
    totalIsZero: false,
    hasAppliedGlobalDiscount: false,
    isBetterGlobalDiscountApplied: false,
  };

  test('enough points show the reward', () => {
    expect(isRewardShowable(base)).toBe(true);
  });

  test('not enough points hide the reward', () => {
    expect(isRewardShowable({ ...base, points: 2 })).toBe(false);
  });

  test('a worse global discount is hidden when another one is applied', () => {
    expect(
      isRewardShowable({
        ...base,
        isGlobalDiscount: true,
        hasAppliedGlobalDiscount: true,
        isBetterGlobalDiscountApplied: true,
      }),
    ).toBe(false);
    expect(
      isRewardShowable({
        ...base,
        isGlobalDiscount: true,
        hasAppliedGlobalDiscount: true,
        isBetterGlobalDiscountApplied: false,
      }),
    ).toBe(true);
  });

  test('discounts are hidden on a zero total', () => {
    expect(isRewardShowable({ ...base, totalIsZero: true })).toBe(false);
    expect(isRewardShowable({ ...base, totalIsZero: true, rewardType: 'product' })).toBe(true);
  });
});

describe('collectShowableRewards (sale_order.py:252-293)', () => {
  const reward = (
    id: number,
    overrides: Partial<ClaimableRewardFacts> = {},
  ): ClaimableRewardFacts => ({
    id,
    programId: 5,
    requiredPoints: 0,
    rewardType: 'discount',
    isGlobalDiscount: false,
    ...overrides,
  });

  test('showable rewards are added to the base claimable rewards', () => {
    const result = collectShowableRewards({
      baseClaimable: new Map([[1, [10]]]),
      coupons: [
        { id: 1, programId: 5 },
        { id: 2, programId: 6 },
      ],
      rewardsForProgram: (programId) =>
        programId === 5 ? [reward(10), reward(11, { requiredPoints: 3 })] : [reward(12)],
      appliedRewardIds: [10],
      pointsForCoupon: (coupon) => (coupon.id === 1 ? 5 : 1),
      totalIsZero: false,
      appliedGlobalDiscountRewardId: null,
      isBetterGlobalDiscountApplied: () => false,
    });
    expect([...result]).toEqual([
      [1, [10, 11]],
      [2, [12]],
    ]);
  });

  test('a global discount beaten by the applied one is not added', () => {
    const result = collectShowableRewards({
      baseClaimable: new Map(),
      coupons: [{ id: 1, programId: 5 }],
      rewardsForProgram: () => [
        reward(13, { isGlobalDiscount: true }),
        reward(14, { isGlobalDiscount: true }),
      ],
      appliedRewardIds: [],
      pointsForCoupon: () => 10,
      totalIsZero: false,
      appliedGlobalDiscountRewardId: 99,
      isBetterGlobalDiscountApplied: (current, next) => current === 99 && next === 13,
    });
    expect([...result]).toEqual([[1, [14]]]);
  });

  test('a zero total hides discounts but keeps other rewards', () => {
    const result = collectShowableRewards({
      baseClaimable: new Map(),
      coupons: [{ id: 1, programId: 5 }],
      rewardsForProgram: () => [reward(15), reward(16, { rewardType: 'product' })],
      appliedRewardIds: [],
      pointsForCoupon: () => 1,
      totalIsZero: true,
      appliedGlobalDiscountRewardId: null,
      isBetterGlobalDiscountApplied: () => false,
    });
    expect([...result]).toEqual([[1, [16]]]);
  });
});
