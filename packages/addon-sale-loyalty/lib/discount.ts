// Discount arithmetic of sale_loyalty: _get_discount_amount
// (sale_order.py:1071-1084), _best_global_discount_already_applied
// (:1018-1069), the maximum discount and factor of _get_reward_values_discount
// (:698-712), its point cost (:715-724) and the product reward count of
// _get_reward_values_product (:357-366). Currency conversion is
// @odoo/pkg-currency's convert and stays with the caller.

import { compareCurrencyAmounts, roundCurrency } from '@odoo/pkg-currency';
import { floatRound } from '@odoo/pkg-currency/float-round';

export type DiscountAmountReward =
  | { readonly discountMode: 'per_order'; readonly convertedAmount: number }
  | { readonly discountMode: 'percent'; readonly discount: number }
  | { readonly discountMode: 'per_point' };

/**
 * _get_discount_amount: the converted fixed amount for per_order, the
 * discountable share for percent and nothing for per_point (Odoo returns
 * None).
 */
export function computeDiscountAmount(
  reward: DiscountAmountReward,
  discountable: number,
): number | null {
  switch (reward.discountMode) {
    case 'per_order':
      return reward.convertedAmount;
    case 'percent':
      return discountable * (reward.discount / 100);
    default:
      return null;
  }
}

export type GlobalDiscountReward =
  | { readonly discountMode: 'per_order'; readonly convertedAmount: number }
  | { readonly discountMode: 'percent'; readonly discount: number };

export interface GlobalDiscountRef {
  readonly id: bigint;
  readonly discount: GlobalDiscountReward;
}

export interface BestGlobalDiscountInput {
  readonly current: GlobalDiscountRef;
  readonly next: GlobalDiscountRef;
  readonly discountable: number;
  readonly currencyRounding: number;
}

/**
 * _best_global_discount_already_applied: whether the current reward is at
 * least as good as the new one. When both discounts exceed the discountable
 * amount the smaller one wins, so the customer keeps the bigger voucher.
 */
export function isBestGlobalDiscountAlreadyApplied(input: BestGlobalDiscountInput): boolean {
  if (input.current.id === input.next.id) return true;
  const discountCurrent = computeDiscountAmount(input.current.discount, input.discountable) ?? 0;
  const discountNew = computeDiscountAmount(input.next.discount, input.discountable) ?? 0;
  const currentAbove =
    compareCurrencyAmounts(discountCurrent, input.discountable, input.currencyRounding) >= 0;
  const newAbove =
    compareCurrencyAmounts(discountNew, input.discountable, input.currencyRounding) >= 0;
  const compare = compareCurrencyAmounts(discountCurrent, discountNew, input.currencyRounding);
  if (currentAbove && newAbove) return compare <= 0;
  return compare >= 0;
}

export interface MaxDiscountInput {
  readonly orderAmountTotal: number;
  /** The converted discount_max_amount; 0 means no maximum (Odoo's `or inf`). */
  readonly convertedMaxAmount: number;
  readonly discountMode: string;
  readonly discount: number;
  readonly discountable: number;
  /** The converted reward.discount * points, for per_point. */
  readonly convertedPerPointAmount?: number;
  /** The converted reward.discount, for per_order. */
  readonly convertedPerOrderAmount?: number;
}

/**
 * The max_discount of _get_reward_values_discount: never more than the order
 * total, the reward's maximum and the mode's own limit.
 */
export function computeMaxDiscount(input: MaxDiscountInput): number {
  let maxDiscount = Math.min(input.orderAmountTotal, input.convertedMaxAmount || Infinity);
  if (input.discountMode === 'per_point') {
    maxDiscount = Math.min(maxDiscount, input.convertedPerPointAmount ?? Infinity);
  } else if (input.discountMode === 'per_order') {
    maxDiscount = Math.min(maxDiscount, input.convertedPerOrderAmount ?? Infinity);
  } else if (input.discountMode === 'percent') {
    maxDiscount = Math.min(maxDiscount, input.discountable * (input.discount / 100));
  }
  return maxDiscount;
}

/** The discount_factor of _get_reward_values_discount. */
export function computeDiscountFactor(maxDiscount: number, discountable: number): number {
  return discountable ? Math.min(1, maxDiscount / discountable) : 1;
}

export interface PointCostInput {
  readonly requiredPoints: number;
  readonly clearWallet: boolean;
  readonly realPoints: number;
  readonly discountMode: string;
  /** The converted min(max_discount, discountable), for per_point. */
  readonly convertedDiscount: number;
  readonly discount: number;
  readonly couponRounding: number;
}

/**
 * The point_cost of _get_reward_values_discount: the whole wallet when it is
 * cleared, the converted discount per point when the cost is per point, and
 * else the reward's required points.
 */
export function computePointCost(input: PointCostInput): number {
  if (input.clearWallet) return input.realPoints;
  if (input.discountMode === 'per_point') {
    return roundCurrency(input.convertedDiscount / input.discount, input.couponRounding);
  }
  return input.requiredPoints;
}

export interface ProductRewardInput {
  readonly points: number;
  readonly requiredPoints: number;
  readonly clearWallet: boolean;
  readonly rewardProductQty: number;
}

export interface ProductRewardValues {
  readonly claimableCount: number;
  readonly cost: number;
  readonly productUomQty: number;
}

/**
 * _get_reward_values_product: the whole number of required points claims a
 * reward, a cleared wallet claims exactly one; the cost and the product
 * quantity follow the count.
 */
export function computeProductReward(input: ProductRewardInput): ProductRewardValues {
  const claimableCount = input.clearWallet
    ? 1
    : floatRound(input.points / input.requiredPoints, {
        precisionRounding: 1,
        roundingMethod: 'DOWN',
      });
  const cost = input.clearWallet ? input.points : claimableCount * input.requiredPoints;
  return { claimableCount, cost, productUomQty: input.rewardProductQty * claimableCount };
}

/** The sequence of a reward line: after the last non-reward line, default 10. */
export function computeRewardSequence(
  lineSequences: readonly number[],
  defaultSequence = 10,
): number {
  return (lineSequences.length > 0 ? Math.max(...lineSequences) : defaultSequence) + 1;
}
