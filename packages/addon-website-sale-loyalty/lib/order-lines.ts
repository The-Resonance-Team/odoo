/**
 * Pure decisions of the `sale.order.line` and `sale.order` overrides of the
 * addon. Each function takes plain facts and the value the base module
 * computed, and returns the value Odoo's super call would produce.
 */

export interface RewardLineFacts {
  id: number;
  isRewardLine: boolean;
  rewardId: number | null;
  rewardType: string | null;
  couponId: number | null;
  couponCode: string | null;
  productUomQty: number;
}

export interface NamedRewardLineFacts {
  isRewardLine: boolean;
  name: string;
}

/**
 * A reward line is its own header; every other line keeps the base header.
 *
 * Odoo: `website_sale_loyalty/models/sale_order_line.py:11-14`
 * (`SaleOrderLine._get_line_header`).
 */
export function getLineHeader(line: NamedRewardLineFacts, superHeader: string): string {
  return line.isRewardLine ? line.name : superHeader;
}

/**
 * Reward lines can never be reordered, the base decision applies elsewhere.
 *
 * Odoo: `website_sale_loyalty/models/sale_order_line.py:16-18`
 * (`SaleOrderLine._is_reorder_allowed`).
 */
export function isReorderAllowed(
  line: Pick<RewardLineFacts, 'rewardId'>,
  superAllowed: boolean,
): boolean {
  return !line.rewardId && superAllowed;
}

/**
 * The strikethrough price is hidden on reward lines.
 *
 * Odoo: `website_sale_loyalty/models/sale_order_line.py:30-32`
 * (`SaleOrderLine._should_show_strikethrough_price`).
 */
export function shouldShowStrikethroughPrice(
  line: Pick<RewardLineFacts, 'isRewardLine'>,
  superShown: boolean,
): boolean {
  return superShown && !line.isRewardLine;
}

/**
 * Reward lines are only sellable when their reward is a free product; the
 * other reward types (discount, shipping, payment) are not.
 *
 * Odoo: `website_sale_loyalty/models/sale_order_line.py:34-42`
 * (`SaleOrderLine._is_sellable`).
 */
export function isSellable(
  line: Pick<RewardLineFacts, 'isRewardLine' | 'rewardType'>,
  superSellable: boolean,
): boolean {
  return superSellable && (!line.isRewardLine || line.rewardType === 'product');
}

/**
 * Rewards removed from an order while the cart deletes a reward line become
 * disabled for automatic claiming again, grouped per order.
 *
 * Odoo: `website_sale_loyalty/models/sale_order_line.py:20-28`
 * (`SaleOrderLine.unlink`), reached from `_cart_update_order_line` when the
 * quantity drops to zero or below (`sale_order.py:186-191`).
 */
export function collectDisabledAutoRewards(
  lines: readonly { orderId: number; rewardId: number | null }[],
): Map<number, number[]> {
  const disabledPerOrder = new Map<number, number[]>();
  for (const line of lines) {
    if (!line.rewardId) {
      continue;
    }
    const rewards = disabledPerOrder.get(line.orderId) ?? [];
    if (!rewards.includes(line.rewardId)) {
      rewards.push(line.rewardId);
    }
    disabledPerOrder.set(line.orderId, rewards);
  }
  return disabledPerOrder;
}

/**
 * Whether deleting a line (quantity `<= 0`) has to go through the context
 * flag that disables its reward for automatic claiming.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:186-191`
 * (`SaleOrder._cart_update_order_line`).
 */
export function shouldMarkRewardLineDeleted(input: {
  quantity: number;
  couponId: number | null;
  rewardId: number | null;
}): boolean {
  return input.quantity <= 0 && Boolean(input.couponId) && Boolean(input.rewardId);
}

/**
 * Lines whose reward is a shipping reward.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:204-206`
 * (`SaleOrder._get_free_shipping_lines`).
 */
export function getFreeShippingLines<T extends Pick<RewardLineFacts, 'rewardType'>>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => line.rewardType === 'shipping');
}

/**
 * The base non-delivery lines without the free shipping reward lines.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:200-202`
 * (`SaleOrder._get_non_delivery_lines`).
 */
export function getNonDeliveryLines<T extends { id: number }>(
  baseLines: readonly T[],
  freeShippingLines: readonly T[],
): T[] {
  const excluded = new Set(freeShippingLines.map((line) => line.id));
  return baseLines.filter((line) => !excluded.has(line.id));
}

/**
 * Threshold lines plus the donation lines, which never count toward a
 * minimum amount.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:208-210`
 * (`SaleOrder._get_no_effect_on_threshold_lines`).
 */
export function getNoEffectOnThresholdLines<T extends { id: number }>(
  baseLines: readonly T[],
  donationLines: readonly T[],
): T[] {
  const result = [...baseLines];
  const seen = new Set(result.map((line) => line.id));
  for (const line of donationLines) {
    if (!seen.has(line.id)) {
      seen.add(line.id);
      result.push(line);
    }
  }
  return result;
}

/**
 * GA4 tracking ignores loyalty reward lines.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:226-228`
 * (`SaleOrder._get_order_tracking_lines`).
 */
export function getOrderTrackingLines<T extends Pick<RewardLineFacts, 'isRewardLine'>>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !line.isRewardLine);
}

/**
 * Applied coupon and promotion codes as one comma-separated string.
 *
 * The coupon recordset is deduplicated across order lines before its codes are
 * mapped, so a coupon used by several lines appears once. Odoo assumes every
 * coupon has a code (a false code breaks `join`); `null` codes are joined as
 * empty strings here.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:218-224`
 * (`SaleOrder._get_applied_coupon_codes`).
 */
export function getAppliedCouponCodes(
  lines: readonly Pick<RewardLineFacts, 'couponId' | 'couponCode'>[],
): string {
  const codes: (string | null)[] = [];
  const seen = new Set<number>();
  for (const line of lines) {
    if (line.couponId === null || seen.has(line.couponId)) {
      continue;
    }
    seen.add(line.couponId);
    codes.push(line.couponCode);
  }
  return codes.join(',');
}

/**
 * The base order tracking info plus the applied coupon codes, when any.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:212-216`
 * (`SaleOrder._get_order_tracking_info`).
 */
export function getOrderTrackingInfo<T extends Record<string, unknown>>(
  baseInfo: T,
  couponCodes: string,
): T & { coupon?: string } {
  if (!couponCodes) {
    return baseInfo;
  }
  return { ...baseInfo, coupon: couponCodes };
}

/**
 * The cart quantity without the quantities of the reward lines: rewards are
 * not products the customer bought.
 *
 * `int(sum(...))` truncates toward zero, like `Math.trunc`.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:156-160`
 * (`SaleOrder._compute_cart_info`).
 */
export function computeCartQuantity(
  baseQuantity: number,
  rewardLines: readonly Pick<RewardLineFacts, 'productUomQty'>[],
): number {
  const rewardQuantity = rewardLines.reduce((total, line) => total + line.productUomQty, 0);
  return baseQuantity - Math.trunc(rewardQuantity);
}

/**
 * The standard cart-add logic never touches reward lines.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:295-302`
 * (`SaleOrder._cart_find_product_line`).
 */
export function filterCartFindProductLines<T extends Pick<RewardLineFacts, 'isRewardLine'>>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !line.isRewardLine);
}

export const APPLIED_REWARDS_CHANGED_WARNING =
  'Applied rewards have changed. Please review your cart.';

export interface CartTaxesAndPricesResult {
  changed: boolean;
  warning: string | null;
}

/**
 * After recomputing prices, a new automatic reward application forces the
 * cart to be reviewed; otherwise the base `changed` flag is kept.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:304-315`
 * (`SaleOrder._update_cart_taxes_and_prices`).
 */
export function getCartTaxesAndPricesResult(
  autoAppliedRewards: boolean,
  baseChanged: boolean,
): CartTaxesAndPricesResult {
  if (autoAppliedRewards) {
    return { changed: true, warning: APPLIED_REWARDS_CHANGED_WARNING };
  }
  return { changed: baseChanged, warning: null };
}
