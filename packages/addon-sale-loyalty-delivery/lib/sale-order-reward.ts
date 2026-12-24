// Pure reward line values from
// odoo-old/addons/sale_loyalty_delivery/models/sale_order.py:30-63.

import {
  clearCommand,
  linkCommand,
  type ClearCommand,
  type Id,
  type LinkCommand,
} from './commands';
import { SHIPPING_REWARD_TYPE } from './loyalty-reward';

export interface FreeShippingReward {
  readonly id: Id;
  readonly description: string;
  readonly requiredPoints: number;
  readonly clearWallet: boolean;
  /** Falsy (0 or null) means no cap, i.e. infinity. */
  readonly discountMaxAmount: number | null;
  readonly discountLineProductId: Id;
}

export interface DeliveryLineForReward {
  readonly priceUnit: number;
  /** Taxes after _filter_taxes_by_company and fiscal_position_id.map_tax. */
  readonly taxIds: readonly Id[];
}

export interface FreeShippingRewardLineInput {
  readonly orderId: Id;
  readonly reward: FreeShippingReward;
  readonly couponId: Id;
  /** Result of _get_real_points_for_coupon, used only when clear_wallet is set. */
  readonly realPointsForCoupon: number;
  /** First order_line with is_delivery, or null when none exists. */
  readonly deliveryLine: DeliveryLineForReward | null;
  /** sequence values of the order's non-reward lines. */
  readonly nonRewardLineSequences: readonly number[];
}

export interface FreeShippingRewardLineValues {
  readonly name: string;
  readonly reward_id: Id;
  readonly coupon_id: Id;
  readonly points_cost: number;
  readonly product_id: Id;
  readonly price_unit: number;
  readonly product_uom_qty: 1;
  readonly order_id: Id;
  readonly is_reward_line: true;
  readonly sequence: number;
  readonly tax_ids: readonly (ClearCommand | LinkCommand)[];
}

/** _get_reward_values_free_shipping: the single negative free-shipping line. */
export function buildFreeShippingRewardLine(
  input: FreeShippingRewardLineInput,
): FreeShippingRewardLineValues {
  const maxDiscount = input.reward.discountMaxAmount || Infinity;
  const deliveryPrice = input.deliveryLine?.priceUnit || 0;
  const taxIds = input.deliveryLine?.taxIds ?? [];
  const maxSequence = input.nonRewardLineSequences.reduce(
    (max, sequence) => Math.max(max, sequence),
    0,
  );
  return {
    name: `Free Shipping - ${input.reward.description}`,
    reward_id: input.reward.id,
    coupon_id: input.couponId,
    points_cost: input.reward.clearWallet ? input.realPointsForCoupon : input.reward.requiredPoints,
    product_id: input.reward.discountLineProductId,
    price_unit: -Math.min(maxDiscount, deliveryPrice),
    product_uom_qty: 1,
    order_id: input.orderId,
    is_reward_line: true,
    sequence: maxSequence + 1,
    tax_ids: [clearCommand(), ...taxIds.map(linkCommand)],
  };
}

export interface RewardLineValuesDispatch<Shipping, Base> {
  readonly rewardType: string;
  readonly buildShippingLineValues: () => Shipping;
  /** The super()._get_reward_line_values result. */
  readonly buildBaseLineValues: () => Base;
}

/** _get_reward_line_values: shipping rewards take the free-shipping branch. */
export function selectRewardLineValues<Shipping, Base>(
  input: RewardLineValuesDispatch<Shipping, Base>,
): Shipping | Base {
  return input.rewardType === SHIPPING_REWARD_TYPE
    ? input.buildShippingLineValues()
    : input.buildBaseLineValues();
}
