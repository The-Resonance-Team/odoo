// Reward totals and loyalty display data of sale_loyalty:
// _compute_reward_total (sale_order.py:38-49), _compute_extra_total_fields
// (:51-80), _get_loyalty_data (:162-187) and _compute_gift_card_count
// (:82-91). Field assignments, the read_group and the translations stay with
// the caller.

export interface RewardAmountLine {
  /** line.reward_id.reward_type; null when the line has no reward. */
  readonly rewardType: string | null;
  readonly priceSubtotal: number;
  /** line.product_id.lst_price */
  readonly productListPrice: number;
  readonly productUomQty: number;
}

/**
 * _compute_reward_total: discount and gift rewards add their subtotal, free
 * product rewards remove the product's list price times its quantity.
 */
export function computeRewardAmount(lines: readonly RewardAmountLine[]): number {
  let rewardAmount = 0;
  for (const line of lines) {
    if (line.rewardType === null) continue;
    if (line.rewardType !== 'product') {
      rewardAmount += line.priceSubtotal;
    } else {
      rewardAmount -= line.productListPrice * line.productUomQty;
    }
  }
  return rewardAmount;
}

export interface LoyaltyData {
  readonly pointName: string;
  readonly issued: number;
  readonly cost: number;
}

export interface LoyaltyDataInput {
  readonly state: string;
  /** self._origin.id; null when the order has no stored origin. */
  readonly originId: bigint | null;
  /** The first _read_group row for the origin, issued:sum and used:sum. */
  readonly historyGroup: { readonly issued: number; readonly cost: number } | null;
  /** coupon_point_ids.coupon_id.point_name */
  readonly couponPointNames: readonly string[];
  /** The generic translated name, "Points" in English. */
  readonly fallbackPointName: string;
}

/**
 * _get_loyalty_data: only a confirmed stored order with history rows has
 * data; the point name is the single coupon's name or the generic name.
 */
export function computeLoyaltyData(input: LoyaltyDataInput): LoyaltyData | null {
  if (input.state !== 'sale' || input.originId === null || input.historyGroup === null) {
    return null;
  }
  return {
    pointName:
      input.couponPointNames.length === 1 ? input.couponPointNames[0] : input.fallbackPointName,
    issued: input.historyGroup.issued,
    cost: input.historyGroup.cost,
  };
}

export interface LoyaltyExtraTotalLine {
  readonly label: string;
  readonly value: number;
  readonly isNotMonetary: true;
}

export interface LoyaltyExtraTotalGroup {
  readonly sequence: 3;
  readonly name: 'loyalty';
  readonly lines: readonly [LoyaltyExtraTotalLine, LoyaltyExtraTotalLine];
}

/**
 * The loyalty group of _compute_extra_total_fields: issued then used points,
 * both non-monetary. Labels are Odoo's English source strings; translations
 * are not ported.
 */
export function buildLoyaltyExtraTotalGroup(data: LoyaltyData): LoyaltyExtraTotalGroup {
  return {
    sequence: 3,
    name: 'loyalty',
    lines: [
      { label: `${data.pointName} Issued`, value: data.issued, isNotMonetary: true },
      { label: `${data.pointName} Used`, value: data.cost, isNotMonetary: true },
    ],
  };
}

/**
 * _compute_gift_card_count: the _read_group count of gift-card loyalty cards
 * per order, zero for an order with none.
 */
export function computeGiftCardCounts(
  orderIds: readonly bigint[],
  groups: readonly (readonly [bigint, number])[],
): Map<bigint, number> {
  const counts = new Map(groups);
  return new Map(orderIds.map((orderId) => [orderId, counts.get(orderId) ?? 0]));
}
