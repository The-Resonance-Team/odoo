import { describe, expect, test } from 'bun:test';

import {
  isAutoClaimableReward,
  planAutoApplyRewards,
  planPendingCoupon,
  type AutoRewardFacts,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py.

const claimable: AutoRewardFacts = {
  programRewardCount: 1,
  isNominative: false,
  rewardType: 'discount',
  multiProduct: false,
  isDisabled: false,
  isAlreadyApplied: false,
};

describe('isAutoClaimableReward (sale_order.py:70-101)', () => {
  test('a single non-nominative, untouched reward is auto-claimable', () => {
    expect(isAutoClaimableReward(claimable)).toBe(true);
    expect(isAutoClaimableReward({ ...claimable, rewardType: 'product' })).toBe(true);
  });

  test('a program with several rewards is skipped', () => {
    expect(isAutoClaimableReward({ ...claimable, programRewardCount: 2 })).toBe(false);
  });

  test('nominative programs are skipped', () => {
    expect(isAutoClaimableReward({ ...claimable, isNominative: true })).toBe(false);
  });

  test('multi-product product rewards are skipped', () => {
    expect(isAutoClaimableReward({ ...claimable, rewardType: 'product', multiProduct: true })).toBe(
      false,
    );
    expect(
      isAutoClaimableReward({ ...claimable, rewardType: 'discount', multiProduct: true }),
    ).toBe(true);
  });

  test('disabled and already applied rewards are skipped', () => {
    expect(isAutoClaimableReward({ ...claimable, isDisabled: true })).toBe(false);
    expect(isAutoClaimableReward({ ...claimable, isAlreadyApplied: true })).toBe(false);
  });

  test('the plan keeps the claimable rewards in order', () => {
    expect(
      planAutoApplyRewards([
        { ...claimable, couponId: 1, rewardId: 10 },
        { ...claimable, couponId: 2, rewardId: 11, isNominative: true },
        { ...claimable, couponId: 3, rewardId: 12 },
      ]).map((candidate) => candidate.rewardId),
    ).toEqual([10, 12]);
  });
});

describe('planPendingCoupon (sale_order.py:49-63)', () => {
  test('an error keeps the pending code', () => {
    expect(planPendingCoupon({ kind: 'error', error: 'Invalid code' })).toEqual({
      keepPendingCode: true,
      rewardToApply: null,
    });
  });

  test('a single coupon with a single plain reward is applied', () => {
    expect(
      planPendingCoupon({
        kind: 'rewards',
        rewardsByCoupon: new Map([[4, [{ rewardId: 9, multiProduct: false }]]]),
      }),
    ).toEqual({ keepPendingCode: false, rewardToApply: { couponId: 4, rewardId: 9 } });
  });

  test('a multi-product reward waits for the customer', () => {
    expect(
      planPendingCoupon({
        kind: 'rewards',
        rewardsByCoupon: new Map([[4, [{ rewardId: 9, multiProduct: true }]]]),
      }),
    ).toEqual({ keepPendingCode: false, rewardToApply: null });
  });

  test('several coupons or rewards wait for the customer', () => {
    expect(
      planPendingCoupon({
        kind: 'rewards',
        rewardsByCoupon: new Map([
          [4, [{ rewardId: 9, multiProduct: false }]],
          [5, [{ rewardId: 10, multiProduct: false }]],
        ]),
      }).rewardToApply,
    ).toBeNull();
    expect(
      planPendingCoupon({
        kind: 'rewards',
        rewardsByCoupon: new Map([
          [
            4,
            [
              { rewardId: 9, multiProduct: false },
              { rewardId: 10, multiProduct: false },
            ],
          ],
        ]),
      }).rewardToApply,
    ).toBeNull();
  });
});
