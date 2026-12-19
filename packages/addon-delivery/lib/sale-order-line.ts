// Pure ports of the delivery extensions of sale.order.line.
// Source: odoo-old/addons/delivery/models/sale_order_line.py (pinned
// 67611077d3ee):
//   _can_be_invoiced_alone              :16-17
//   _compute_product_qty               :19-27
//   unlink                             :29-31
//   _is_delivery                       :33-35
//   _get_accrual_domain                :37-42
//   _get_invalid_delivery_weight_lines  :44-53
//   _check_line_unlink                 :55-65
//   _compute_pricelist_item_id         :67-71
// Writes and unlinks stay in the caller.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/**
 * _compute_product_qty (:19-27): no product, no line UoM or no quantity gives
 * 0.0; otherwise the ordered quantity converted to the product's UoM.
 */
export function computeSaleLineProductQty(input: {
  readonly hasProduct: boolean;
  readonly lineUnit: UnitOfMeasure | null;
  readonly productUomQty: number;
  readonly productUnit: UnitOfMeasure | null;
  /** The 'Product Unit' decimal precision. */
  readonly digits: number;
}): number {
  if (!input.hasProduct || !input.lineUnit || !input.productUomQty) return 0.0;
  return computeQuantity(input.lineUnit, input.productUomQty, input.productUnit, {
    digits: input.digits,
  });
}

/** _can_be_invoiced_alone (:16-17): a delivery line is never invoiced alone. */
export function canBeInvoicedAlone(superValue: boolean, isDelivery: boolean): boolean {
  return superValue && !isDelivery;
}

/**
 * _get_accrual_domain (:37-42): the super domain AND-ed with
 * is_delivery = False. The Domain.AND flattening is the caller's; this appends
 * the delivery leaf.
 */
export function computeAccrualDomain(
  baseDomain: readonly (readonly [string, string, unknown])[],
): readonly (readonly [string, string, unknown])[] {
  return [...baseDomain, ['is_delivery', '=', false]];
}

/**
 * _get_invalid_delivery_weight_lines (:44-53): physical products with a
 * positive converted quantity and no weight.
 */
export function getInvalidDeliveryWeightLines<
  T extends {
    readonly productQty: number;
    readonly productType?: string | null;
    readonly productWeight?: number | null;
  },
>(lines: readonly T[]): T[] {
  return lines.filter(
    (line) =>
      line.productQty > 0 &&
      line.productType !== 'service' &&
      line.productType !== 'combo' &&
      (line.productWeight ?? 0) === 0,
  );
}

/** _check_line_unlink (:55-65): delivery lines are deletable from a confirmed order. */
export function checkLineUnlink<T extends { readonly isDelivery?: boolean }>(
  undeletableLines: readonly T[],
): T[] {
  return undeletableLines.filter((line) => !line.isDelivery);
}

/** _compute_pricelist_item_id (:67-71): delivery lines have no pricelist item. */
export function computePricelistItemId<T>(isDelivery: boolean, superValue: T): T | null {
  return isDelivery ? null : superValue;
}

/** _is_delivery (:33-35): the line flag. */
export function isDeliveryLine(isDelivery: boolean): boolean {
  return isDelivery;
}

/**
 * unlink (:29-31): unlinking delivery lines clears the carrier of their orders.
 * Returns the order ids whose carrier must be cleared.
 */
export function planDeliveryLineUnlink(
  lines: readonly {
    readonly isDelivery?: boolean;
    readonly orderId?: bigint | null;
    readonly orderCarrierId?: bigint | null;
  }[],
): readonly bigint[] {
  const orderIds: bigint[] = [];
  for (const line of lines) {
    if (!line.isDelivery || line.orderId == null || line.orderCarrierId == null) continue;
    if (!orderIds.includes(line.orderId)) orderIds.push(line.orderId);
  }
  return orderIds;
}
