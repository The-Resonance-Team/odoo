// sale.order extensions (odoo-old/addons/sale_purchase/models/sale_order.py):
//   _compute_purchase_order_count :15-18 with _get_purchase_orders :54-55
//   action_view_purchase_orders   :34-52
//   _activity_cancel_on_purchase  :57-79
//
// The searches, activities and writes stay in the caller.

import type { ActionPlanRecord } from './action';

export interface PurchaseOrderCountInput {
  /** purchase_line_ids.order_id per sale order line; null when unset. */
  readonly purchaseOrderIdsByLine: readonly (bigint | null)[];
}

/**
 * _compute_purchase_order_count: the number of distinct purchase orders behind
 * the sale order lines (a recordset union).
 */
export function computePurchaseOrderCount(input: PurchaseOrderCountInput): number {
  const purchaseOrderIds = new Set<bigint>();
  for (const purchaseOrderId of input.purchaseOrderIdsByLine) {
    if (purchaseOrderId !== null) purchaseOrderIds.add(purchaseOrderId);
  }
  return purchaseOrderIds.size;
}

/**
 * action_view_purchase_orders: one generated purchase order opens its form,
 * several open the list filtered on their ids.
 */
export function planPurchaseOrdersAction(input: {
  readonly purchaseOrderIds: readonly bigint[];
  readonly saleName: string;
}): ActionPlanRecord {
  const base = { resModel: 'purchase.order', type: 'ir.actions.act_window' } as const;
  if (input.purchaseOrderIds.length === 1) {
    return { ...base, viewMode: 'form', resId: input.purchaseOrderIds[0] };
  }
  return {
    ...base,
    viewMode: 'list,form',
    name: `Purchase Order generated from ${input.saleName}`,
    domain: [['id', 'in', [...input.purchaseOrderIds]]],
  };
}

export interface PurchaseLineActivityFields {
  readonly purchaseOrderId: bigint;
  readonly saleLineId: bigint | null;
  readonly state: string | false | null;
  /** product_id.service_tracking. */
  readonly serviceTracking: string | false | null;
  readonly companyId: bigint | null;
}

export interface PurchaseLineActivityFilter {
  /** The cancelled sale order's order line ids. */
  readonly saleLineIds: readonly bigint[];
  /** The sale orders' company ids. */
  readonly companyIds: readonly bigint[];
}

/**
 * _activity_cancel_on_purchase search domain: a non-cancelled purchase line
 * (SQL != excludes NULL and False)
 * of a subcontracting service, in one of the sale order companies, whose sale
 * line belongs to the cancelled orders.
 */
export function matchesCancelActivityPurchaseLine(
  line: PurchaseLineActivityFields,
  filter: PurchaseLineActivityFilter,
): boolean {
  return (
    line.saleLineId !== null &&
    filter.saleLineIds.includes(line.saleLineId) &&
    line.state !== 'cancel' &&
    line.state !== null &&
    line.state !== false &&
    line.serviceTracking === 'subcontract' &&
    line.companyId !== null &&
    filter.companyIds.includes(line.companyId)
  );
}

export interface PurchaseOrderSaleLines {
  readonly purchaseOrderId: bigint;
  readonly saleLineIds: readonly bigint[];
}

/**
 * _activity_cancel_on_purchase grouping (:69-72): the matching purchase
 * lines are grouped by purchase order so each order gets one activity; the
 * map value is a sale.order.line recordset union, modelled as ordered
 * distinct ids.
 */
export function groupSaleLinesByPurchaseOrder(
  lines: readonly PurchaseLineActivityFields[],
): readonly PurchaseOrderSaleLines[] {
  const grouped = new Map<bigint, bigint[]>();
  for (const line of lines) {
    if (line.saleLineId === null) continue;
    const saleLineIds = grouped.get(line.purchaseOrderId);
    if (saleLineIds === undefined) {
      grouped.set(line.purchaseOrderId, [line.saleLineId]);
    } else if (!saleLineIds.includes(line.saleLineId)) {
      saleLineIds.push(line.saleLineId);
    }
  }
  return [...grouped].map(([purchaseOrderId, saleLineIds]) => ({
    purchaseOrderId,
    saleLineIds,
  }));
}

/**
 * The activity user of _activity_cancel_on_purchase (:74-76): the purchase
 * order responsible, or the current user when it has none.
 */
export function computePurchaseActivityUserId(
  purchaseOrderUserId: bigint | null,
  currentUserId: bigint,
): bigint {
  return purchaseOrderUserId ?? currentUserId;
}
