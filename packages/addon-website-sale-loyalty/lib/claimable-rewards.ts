import type { Domain } from './domain';

/**
 * Coupons the e-commerce cart may show, and the reward filters applied to
 * them. Odoo iterates `loyalty.card` records and filters their program's
 * rewards before offering them.
 */

export interface ClaimableCouponFacts {
  id: number;
  programId: number;
}

export interface ClaimableRewardFacts {
  id: number;
  programId: number;
  requiredPoints: number;
  rewardType: string;
  isGlobalDiscount: boolean;
}

/**
 * Domain of the loyalty cards shown on the cart.
 *
 * The card must belong to the order's partner and to a program of the order's
 * program domain. It must either be triggered by a code, or be an automatic
 * future program with points left (or no expiration), and it must not be
 * expired. Future programs only count points already on the card.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:252-293`
 * (`SaleOrder._get_claimable_and_showable_rewards`).
 */
export function buildClaimableCardsDomain(input: {
  partnerId: number;
  programDomain: Domain;
  today: string;
}): Domain {
  return [
    ['partner_id', '=', input.partnerId],
    ['program_id', 'any', input.programDomain],
    '|',
    ['program_id.trigger', '=', 'with_code'],
    '&',
    ['program_id.trigger', '=', 'auto'],
    ['program_id.applies_on', '=', 'future'],
    '|',
    ['expiration_date', '=', false],
    ['expiration_date', '>=', input.today],
    '|',
    ['program_id.applies_on', '!=', 'future'],
    ['points', '>', 0],
  ];
}

export interface RewardShowabilityFacts {
  points: number;
  requiredPoints: number;
  rewardType: string;
  isGlobalDiscount: boolean;
  totalIsZero: boolean;
  hasAppliedGlobalDiscount: boolean;
  /** Whether the applied global discount beats this one. */
  isBetterGlobalDiscountApplied: boolean;
}

/**
 * A reward is shown when the coupon has enough points, when it is not a
 * global discount worse than the one already applied, and when a discount is
 * not offered on a zero total.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:252-293`
 * (`SaleOrder._get_claimable_and_showable_rewards`), reward loop.
 */
export function isRewardShowable(facts: RewardShowabilityFacts): boolean {
  if (facts.points < facts.requiredPoints) {
    return false;
  }
  if (
    facts.isGlobalDiscount &&
    facts.hasAppliedGlobalDiscount &&
    facts.isBetterGlobalDiscountApplied
  ) {
    return false;
  }
  if (facts.rewardType === 'discount' && facts.totalIsZero) {
    return false;
  }
  return true;
}

export interface CollectShowableRewardsInput {
  /** Rewards already claimable, grouped by coupon id. */
  baseClaimable: ReadonlyMap<number, readonly number[]>;
  coupons: readonly ClaimableCouponFacts[];
  rewardsForProgram: (programId: number) => readonly ClaimableRewardFacts[];
  appliedRewardIds: readonly number[];
  pointsForCoupon: (coupon: ClaimableCouponFacts) => number;
  totalIsZero: boolean;
  appliedGlobalDiscountRewardId: number | null;
  isBetterGlobalDiscountApplied: (currentRewardId: number, newRewardId: number) => boolean;
}

/**
 * Add every showable reward of every card to the base claimable rewards.
 * Rewards already on the order are skipped before the showability checks.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:252-293`
 * (`SaleOrder._get_claimable_and_showable_rewards`).
 */
export function collectShowableRewards(input: CollectShowableRewardsInput): Map<number, number[]> {
  const result = new Map<number, number[]>();
  for (const [couponId, rewardIds] of input.baseClaimable) {
    result.set(couponId, [...rewardIds]);
  }
  const applied = new Set(input.appliedRewardIds);
  for (const coupon of input.coupons) {
    const points = input.pointsForCoupon(coupon);
    for (const reward of input.rewardsForProgram(coupon.programId)) {
      if (applied.has(reward.id)) {
        continue;
      }
      const showable = isRewardShowable({
        points,
        requiredPoints: reward.requiredPoints,
        rewardType: reward.rewardType,
        isGlobalDiscount: reward.isGlobalDiscount,
        totalIsZero: input.totalIsZero,
        hasAppliedGlobalDiscount: input.appliedGlobalDiscountRewardId !== null,
        isBetterGlobalDiscountApplied:
          reward.isGlobalDiscount && input.appliedGlobalDiscountRewardId !== null
            ? input.isBetterGlobalDiscountApplied(input.appliedGlobalDiscountRewardId, reward.id)
            : false,
      });
      if (!showable) {
        continue;
      }
      const rewards = result.get(coupon.id) ?? [];
      if (!rewards.includes(reward.id)) {
        rewards.push(reward.id);
      }
      result.set(coupon.id, rewards);
    }
  }
  return result;
}
