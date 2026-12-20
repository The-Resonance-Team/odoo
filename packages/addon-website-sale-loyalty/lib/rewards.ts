/**
 * Reward claiming decisions: which claimable rewards may be applied
 * automatically, and how a pending coupon code is resolved.
 */

export interface AutoRewardFacts {
  /** Number of rewards configured on the coupon's program. */
  programRewardCount: number;
  isNominative: boolean;
  rewardType: string;
  multiProduct: boolean;
  isDisabled: boolean;
  isAlreadyApplied: boolean;
}

/**
 * A reward is auto-claimable when its program has exactly one reward, is not
 * nominative, is not a multi-product product reward, and the reward is neither
 * disabled nor already on the order.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:70-101`
 * (`SaleOrder._auto_apply_rewards`).
 */
export function isAutoClaimableReward(facts: AutoRewardFacts): boolean {
  if (facts.programRewardCount !== 1) {
    return false;
  }
  if (facts.isNominative) {
    return false;
  }
  if (facts.rewardType === 'product' && facts.multiProduct) {
    return false;
  }
  return !facts.isDisabled && !facts.isAlreadyApplied;
}

export interface AutoRewardCandidate extends AutoRewardFacts {
  couponId: number;
  rewardId: number;
}

/**
 * The rewards `_auto_apply_rewards` tries to claim, in claimable-reward order.
 * Applying them (and counting the ones that raise or return an error) is the
 * caller's; the Odoo method returns whether at least one was applied.
 */
export function planAutoApplyRewards(
  candidates: readonly AutoRewardCandidate[],
): AutoRewardCandidate[] {
  return candidates.filter(isAutoClaimableReward);
}

export interface PendingCouponReward {
  rewardId: number;
  multiProduct: boolean;
}

export type PendingCouponStatus =
  | { kind: 'error'; error: string }
  | { kind: 'rewards'; rewardsByCoupon: ReadonlyMap<number, readonly PendingCouponReward[]> };

export interface PendingCouponPlan {
  /** A failed code stays pending and is retried on the next cart update. */
  keepPendingCode: boolean;
  rewardToApply: { couponId: number; rewardId: number } | null;
}

/**
 * Resolve the status of a pending coupon code.
 *
 * A code that returned an error stays in the session. Otherwise the code is
 * dropped, and a single coupon with a single non multi-product reward is
 * applied right away; anything else waits for the customer to claim it.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:49-63`
 * (`SaleOrder._try_pending_coupon`).
 */
export function planPendingCoupon(status: PendingCouponStatus): PendingCouponPlan {
  if (status.kind === 'error') {
    return { keepPendingCode: true, rewardToApply: null };
  }
  const { rewardsByCoupon } = status;
  if (rewardsByCoupon.size !== 1) {
    return { keepPendingCode: false, rewardToApply: null };
  }
  const [[couponId, rewards]] = rewardsByCoupon;
  if (rewards.length === 1 && !rewards[0].multiProduct) {
    return { keepPendingCode: false, rewardToApply: { couponId, rewardId: rewards[0].rewardId } };
  }
  return { keepPendingCode: false, rewardToApply: null };
}
