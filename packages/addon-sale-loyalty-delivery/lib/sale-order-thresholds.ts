// Pure threshold helpers from
// odoo-old/addons/sale_loyalty_delivery/models/sale_order.py:12-28.

import { LOYALTY_PAYMENT_PROGRAM_TYPES } from './payment-provider';
import { SHIPPING_REWARD_TYPE } from './loyalty-reward';

export interface CouponOrderLine {
  /** null when the line has no coupon_id. */
  readonly couponProgramType: string | null;
  readonly priceUnit: number;
}

/**
 * _compute_amount_total_without_delivery: subtract eWallet and gift card coupon
 * line amounts from the base total so delivery pricing ignores them.
 */
export function computeAmountTotalWithoutDelivery(
  baseAmountTotalWithoutDelivery: number,
  lines: readonly CouponOrderLine[],
): number {
  const subtracted = lines.reduce(
    (sum, line) =>
      line.couponProgramType !== null &&
      LOYALTY_PAYMENT_PROGRAM_TYPES.includes(line.couponProgramType)
        ? sum + line.priceUnit
        : sum,
    0,
  );
  return baseAmountTotalWithoutDelivery - subtracted;
}

export interface ThresholdOrderLine {
  readonly isDelivery: boolean;
  /** null when the line has no reward_id. */
  readonly rewardType: string | null;
}

/** _get_no_effect_on_threshold_lines: append delivery and shipping-reward lines. */
export function getNoEffectOnThresholdLines<T extends ThresholdOrderLine>(
  baseLines: readonly T[],
  lines: readonly T[],
): T[] {
  return [
    ...baseLines,
    ...lines.filter((line) => line.isDelivery || line.rewardType === SHIPPING_REWARD_TYPE),
  ];
}
