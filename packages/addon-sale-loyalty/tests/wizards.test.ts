// Odoo 20 source: sale_loyalty/wizard/sale_loyalty_coupon_wizard.py:17-31,
// wizard/sale_loyalty_reward_wizard.py:41-83 and
// controllers/gift_card.py:11-39; sale_loyalty/tests/test_program_with_code_operations.py
// :671-693 (re-applying a not claimed coupon code).
import { describe, expect, test } from 'bun:test';

import {
  computeSelectedProductId,
  planCouponWizardAction,
  selectCouponForReward,
  selectUnusedCouponIds,
  SINGLE_EMAIL_PATTERN,
  validateGiftCardSend,
  validateRewardWizard,
} from '../index';

describe('sale.loyalty.coupon.wizard.action_apply (sale_loyalty_coupon_wizard.py:17-31)', () => {
  test('an invalid order errors', () => {
    expect(planCouponWizardAction({ orderId: null, rewardsByCoupon: new Map() })).toEqual({
      error: 'Invalid sales order.',
    });
  });

  test('a code error is returned', () => {
    expect(
      planCouponWizardAction({
        orderId: 1n,
        error: 'This code is invalid (X).',
        rewardsByCoupon: new Map(),
      }),
    ).toEqual({ error: 'This code is invalid (X).' });
  });

  test('the reward wizard opens with every reward of the status', () => {
    expect(
      planCouponWizardAction({
        orderId: 1n,
        rewardsByCoupon: new Map([
          [10n, [4n, 5n]],
          [11n, [5n, 6n]],
        ]),
      }),
    ).toEqual({ action: { activeId: 1n, defaultRewardIds: [4n, 5n, 6n] } });
  });
});

describe('sale.loyalty.reward.wizard (sale_loyalty_reward_wizard.py:41-83)', () => {
  test('only a product reward selects its first product', () => {
    // _compute_selected_product_id (:41-46).
    expect(computeSelectedProductId({ rewardType: 'product', rewardProductIds: [4n, 5n] })).toBe(
      4n,
    );
    expect(computeSelectedProductId({ rewardType: 'discount', rewardProductIds: [4n] })).toBeNull();
    expect(computeSelectedProductId({ rewardType: 'product', rewardProductIds: [] })).toBeNull();
  });

  test('the first coupon claiming the selected reward is chosen', () => {
    // action_apply (:48-70).
    const claimable = new Map([
      [10n, [4n]],
      [11n, [4n, 5n]],
    ]);
    expect(selectCouponForReward({ selectedRewardId: 5n, claimableRewards: claimable })).toBe(11n);
    expect(selectCouponForReward({ selectedRewardId: 6n, claimableRewards: claimable })).toBeNull();
    expect(
      selectCouponForReward({ selectedRewardId: null, claimableRewards: claimable }),
    ).toBeNull();
  });

  test('the apply validation messages', () => {
    expect(
      validateRewardWizard({
        selectedRewardId: null,
        selectedCouponId: null,
        rewardDescription: 'X',
      }),
    ).toBe('No reward selected.');
    expect(
      validateRewardWizard({
        selectedRewardId: 1n,
        selectedCouponId: null,
        rewardDescription: 'X',
      }),
    ).toBe('Coupon not found while trying to add the following reward: X');
    expect(
      validateRewardWizard({ selectedRewardId: 1n, selectedCouponId: 2n, rewardDescription: 'X' }),
    ).toBeNull();
  });

  test('unused current-program coupons are unlinked', () => {
    // _unlink_unused_coupon_ids (:76-83).
    expect(
      selectUnusedCouponIds({
        entries: [
          { couponId: 1n, programAppliesOn: 'current' },
          { couponId: 2n, programAppliesOn: 'current' },
          { couponId: 3n, programAppliesOn: 'future' },
        ],
        rewardCouponIds: [1n],
      }),
    ).toEqual([2n]);
  });
});

describe('GiftCard.send_gift_card (controllers/gift_card.py:11-39)', () => {
  test('a code and a single normalized email are required', () => {
    expect(validateGiftCardSend({ code: 'ABC', normalizedEmail: 'a@b.co' })).toEqual({
      ok: true,
      email: 'a@b.co',
    });
    expect(validateGiftCardSend({ code: '', normalizedEmail: 'a@b.co' })).toEqual({
      ok: false,
      reason: 'bad_request',
    });
    expect(validateGiftCardSend({ code: 'ABC', normalizedEmail: null })).toEqual({
      ok: false,
      reason: 'bad_request',
    });
    expect(validateGiftCardSend({ code: 'ABC', normalizedEmail: 'a@b' })).toEqual({
      ok: false,
      reason: 'bad_request',
    });
  });

  test('the single email pattern is odoo.tools.mail.single_email_re', () => {
    // mail.py:804.
    expect(SINGLE_EMAIL_PATTERN.test('first.last+tag@example.co.uk')).toBe(true);
    expect(SINGLE_EMAIL_PATTERN.test('a b@example.com')).toBe(false);
    expect(SINGLE_EMAIL_PATTERN.test('a@b.c')).toBe(false);
  });
});
