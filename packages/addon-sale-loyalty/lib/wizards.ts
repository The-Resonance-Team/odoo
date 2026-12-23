// Pure decisions of the sale_loyalty wizards
// (wizard/sale_loyalty_coupon_wizard.py, sale_loyalty_reward_wizard.py) and
// of the gift-card controller (controllers/gift_card.py).

export type CouponWizardResult =
  | { readonly error: string }
  | {
      readonly action: { readonly activeId: bigint; readonly defaultRewardIds: readonly bigint[] };
    };

/**
 * sale.loyalty.coupon.wizard.action_apply: an invalid order or an error status
 * raises, otherwise the reward wizard opens with every reward of the status.
 */
export function planCouponWizardAction(input: {
  readonly orderId: bigint | null;
  readonly error?: string;
  readonly rewardsByCoupon: ReadonlyMap<bigint, readonly bigint[]>;
}): CouponWizardResult {
  if (input.orderId === null) return { error: 'Invalid sales order.' };
  if (input.error !== undefined) return { error: input.error };
  const rewardIds = new Set<bigint>();
  for (const rewards of input.rewardsByCoupon.values()) {
    for (const rewardId of rewards) rewardIds.add(rewardId);
  }
  return { action: { activeId: input.orderId, defaultRewardIds: [...rewardIds] } };
}

/**
 * sale.loyalty.reward.wizard._compute_selected_product_id: only a product
 * reward selects its first reward product.
 */
export function computeSelectedProductId(input: {
  readonly rewardType: string | null;
  readonly rewardProductIds: readonly bigint[];
}): bigint | null {
  if (input.rewardType !== 'product') return null;
  return input.rewardProductIds[0] ?? null;
}

/**
 * sale.loyalty.reward.wizard.action_apply: the first coupon that can claim the
 * selected reward, or null when no coupon matches.
 */
export function selectCouponForReward(input: {
  readonly selectedRewardId: bigint | null;
  readonly claimableRewards: ReadonlyMap<bigint, readonly bigint[]>;
}): bigint | null {
  if (input.selectedRewardId === null) return null;
  for (const [couponId, rewardIds] of input.claimableRewards) {
    if (rewardIds.includes(input.selectedRewardId)) return couponId;
  }
  return null;
}

/** The validation message of action_apply, or null when it can proceed. */
export function validateRewardWizard(input: {
  readonly selectedRewardId: bigint | null;
  readonly selectedCouponId: bigint | null;
  readonly rewardDescription: string;
}): string | null {
  if (input.selectedRewardId === null) return 'No reward selected.';
  if (input.selectedCouponId === null) {
    return `Coupon not found while trying to add the following reward: ${input.rewardDescription}`;
  }
  return null;
}

/**
 * _unlink_unused_coupon_ids: current-program coupons with points entries but
 * no reward line are unlinked.
 */
export function selectUnusedCouponIds(input: {
  readonly entries: readonly { readonly couponId: bigint; readonly programAppliesOn: string }[];
  readonly rewardCouponIds: readonly bigint[];
}): bigint[] {
  const rewardCoupons = new Set(input.rewardCouponIds);
  const unused = new Set<bigint>();
  for (const entry of input.entries) {
    if (entry.programAppliesOn === 'current' && !rewardCoupons.has(entry.couponId)) {
      unused.add(entry.couponId);
    }
  }
  return [...unused];
}

/** odoo.tools.mail.single_email_re (mail.py:804). */
export const SINGLE_EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

export type GiftCardSendResult =
  | { readonly ok: true; readonly email: string }
  | { readonly ok: false; readonly reason: 'bad_request' };

/**
 * GiftCard.send_gift_card: the normalized email and the code must be present
 * and the email must be a single address; email_normalize itself is the
 * caller's.
 */
export function validateGiftCardSend(input: {
  readonly code: string;
  readonly normalizedEmail: string | null;
}): GiftCardSendResult {
  if (!input.code || !input.normalizedEmail || !SINGLE_EMAIL_PATTERN.test(input.normalizedEmail)) {
    return { ok: false, reason: 'bad_request' };
  }
  return { ok: true, email: input.normalizedEmail };
}
