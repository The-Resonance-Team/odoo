// Pure ports of the POS frontend discount-reward selection of Odoo 20.
// Source: odoo-old/addons/pos_loyalty/static/src/app/models/loyalty_reward.js
// (pinned 67611077d3ee):
//   getDiscountApplicableLines :158-206
//   getDiscountProductIds      :208-229
// The tax grouping and line creation of getRewardLines are the caller's.

import type { LoyaltyPriceLine } from './order-line';
import { getLoyaltyPrice } from './order-line';

/** A pos.order.line as the discount selection reads it. */
export interface DiscountCandidateLine extends LoyaltyPriceLine {
  readonly id: bigint;
  readonly productId: bigint | null;
  readonly qty: number;
  readonly isRewardLine: boolean;
  readonly comboParentId?: bigint | null;
  readonly isTipLine: boolean;
  readonly isServiceFeeLine: boolean;
}

/** The discount reward values the selection reads. */
export interface DiscountRewardRef {
  readonly rewardType: string;
  readonly discountApplicability: string;
  readonly allDiscountProductIds: readonly bigint[];
  readonly rewardProductDomain: string;
}

/**
 * getDiscountProductIds (loyalty_reward.js:208-229): the applicable product ids
 * from the server-shipped list when present, otherwise from the
 * reward_product_domain evaluated client-side; null means unrestricted. The
 * domain evaluation (the web Domain against product.raw) is the caller's
 * contains.
 */
export function getDiscountProductIds(input: {
  readonly allDiscountProductIds: readonly bigint[];
  readonly rewardProductDomain: string;
  readonly products: readonly { readonly id: bigint }[];
  readonly contains: (domain: readonly unknown[], product: { readonly id: bigint }) => boolean;
}): Set<bigint> | null {
  if (input.allDiscountProductIds.length > 0) {
    return new Set(input.allDiscountProductIds);
  }
  const domainStr = input.rewardProductDomain;
  if (!domainStr || domainStr === 'null') {
    return null;
  }
  const domainList = JSON.parse(domainStr) as readonly unknown[];
  if (domainList.length === 0) {
    return null;
  }
  return new Set(
    input.products
      .filter((product) => input.contains(domainList, product))
      .map((product) => product.id),
  );
}

/**
 * getDiscountApplicableLines (loyalty_reward.js:158-206): the positive
 * non-reward, non-combo-child, non-tip, non-service-fee lines with a positive
 * loyalty price; restricted to the reward products for the cheapest and
 * specific applicability, and the cheapest line is the one with the lowest
 * unit price.
 */
export function getDiscountApplicableLines(input: {
  readonly reward: DiscountRewardRef;
  readonly orderLines: readonly DiscountCandidateLine[];
  readonly products: readonly { readonly id: bigint }[];
  readonly contains: (domain: readonly unknown[], product: { readonly id: bigint }) => boolean;
}): DiscountCandidateLine[] {
  if (input.reward.rewardType !== 'discount') {
    return [];
  }
  const candidates = input.orderLines.filter(
    (line) =>
      !line.isRewardLine &&
      !line.comboParentId &&
      !line.isTipLine &&
      line.qty > 0 &&
      getLoyaltyPrice([line]) > 0 &&
      !line.isServiceFeeLine,
  );
  if (input.reward.discountApplicability === 'cheapest') {
    const productIds = getDiscountProductIds({
      allDiscountProductIds: input.reward.allDiscountProductIds,
      rewardProductDomain: input.reward.rewardProductDomain,
      products: input.products,
      contains: input.contains,
    });
    const eligibleLines = productIds
      ? candidates.filter((line) => line.productId !== null && productIds.has(line.productId))
      : candidates;
    let cheapest: DiscountCandidateLine | null = null;
    let cheapestUnitPrice = 0;
    for (const line of eligibleLines) {
      const unitPrice = getLoyaltyPrice([line]) / line.qty;
      if (cheapest === null || unitPrice < cheapestUnitPrice) {
        cheapest = line;
        cheapestUnitPrice = unitPrice;
      }
    }
    return cheapest ? [cheapest] : [];
  }
  if (input.reward.discountApplicability === 'specific') {
    const productIds = getDiscountProductIds({
      allDiscountProductIds: input.reward.allDiscountProductIds,
      rewardProductDomain: input.reward.rewardProductDomain,
      products: input.products,
      contains: input.contains,
    });
    return candidates.filter(
      (line) => !productIds || (line.productId !== null && productIds.has(line.productId)),
    );
  }
  return candidates;
}
