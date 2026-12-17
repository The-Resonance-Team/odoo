// purchase.order extensions (odoo-old/addons/sale_purchase/models/
// purchase_order.py):
//   _compute_sale_order_count :20-23 with _get_sale_orders :60-61
//   _compute_dest_address_id  :26-33 with _should_set_dest_address :84-86
//   action_view_sale_orders   :35-53
//   _activity_cancel_on_sale  :63-82
//
// Searches, activities and writes stay in the caller; these functions decide
// the values and the recordsets.

import type { ActionPlanRecord } from './action';

export interface SaleOrderCount {
  readonly saleOrderCount: number;
  readonly hasSaleOrder: boolean;
}

/**
 * _compute_sale_order_count: the number of distinct sale orders behind the
 * purchase lines (a recordset union), and whether there is any.
 */
export function computeSaleOrderCount(
  saleOrderIdsByLine: readonly (bigint | null)[],
): SaleOrderCount {
  const saleOrderIds = new Set<bigint>();
  for (const saleOrderId of saleOrderIdsByLine) {
    if (saleOrderId !== null) saleOrderIds.add(saleOrderId);
  }
  return { saleOrderCount: saleOrderIds.size, hasSaleOrder: saleOrderIds.size > 0 };
}

/** _should_set_dest_address: only a purchase order with a destination address is updated. */
export function shouldSetDestAddress(destAddressId: bigint | null): boolean {
  return destAddressId !== null;
}

export interface DestAddressInput {
  /** purchase.dest_address_id before the compute. */
  readonly destAddressId: bigint | null;
  /** The partner_shipping_id of each related sale order, null when unset. */
  readonly saleOrdersPartnerShippingIds: readonly (bigint | null)[];
}

/**
 * _compute_dest_address_id: when the purchase order has a destination
 * address and the related sale orders share exactly one shipping partner,
 * that partner becomes the destination.
 */
export function computeDestAddressId(input: DestAddressInput): bigint | null {
  if (!shouldSetDestAddress(input.destAddressId)) return input.destAddressId;
  const shippingIds = new Set<bigint>();
  for (const shippingId of input.saleOrdersPartnerShippingIds) {
    if (shippingId !== null) shippingIds.add(shippingId);
  }
  if (shippingIds.size !== 1) return input.destAddressId;
  return [...shippingIds][0] ?? input.destAddressId;
}

/**
 * action_view_sale_orders: one source sale order opens its form, several open
 * the list filtered on their ids.
 */
export function planSaleOrdersAction(input: {
  readonly saleOrderIds: readonly bigint[];
  readonly purchaseName: string;
}): ActionPlanRecord {
  const base = { resModel: 'sale.order', type: 'ir.actions.act_window' } as const;
  if (input.saleOrderIds.length === 1) {
    return { ...base, viewMode: 'form', resId: input.saleOrderIds[0] };
  }
  return {
    ...base,
    viewMode: 'list,form',
    name: `Sources Sale Orders ${input.purchaseName}`,
    domain: [['id', 'in', [...input.saleOrderIds]]],
  };
}

export interface PurchaseLineSaleLink {
  readonly purchaseLineId: bigint;
  readonly saleOrderId: bigint;
}

export interface SaleOrderPurchaseLines {
  readonly saleOrderId: bigint;
  readonly purchaseLineIds: readonly bigint[];
}

/**
 * _activity_cancel_on_sale: the cancelled purchase lines are grouped by their
 * sale order so each sale order gets one activity. The map value is a
 * purchase.order.line recordset union, modelled as ordered distinct ids.
 */
export function groupPurchaseLinesBySaleOrder(
  lines: readonly PurchaseLineSaleLink[],
): readonly SaleOrderPurchaseLines[] {
  const grouped = new Map<bigint, bigint[]>();
  for (const line of lines) {
    const purchaseLineIds = grouped.get(line.saleOrderId);
    if (purchaseLineIds === undefined) {
      grouped.set(line.saleOrderId, [line.purchaseLineId]);
    } else if (!purchaseLineIds.includes(line.purchaseLineId)) {
      purchaseLineIds.push(line.purchaseLineId);
    }
  }
  return [...grouped].map(([saleOrderId, purchaseLineIds]) => ({
    saleOrderId,
    purchaseLineIds,
  }));
}

/**
 * The activity user of _activity_cancel_on_sale (:76-78): the sale order
 * responsible, or the current user when it has none.
 */
export function computeSaleActivityUserId(
  saleOrderUserId: bigint | null,
  currentUserId: bigint,
): bigint {
  return saleOrderUserId ?? currentUserId;
}
