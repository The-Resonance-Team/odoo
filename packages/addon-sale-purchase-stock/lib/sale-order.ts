// sale.order extension (odoo-old/addons/sale_purchase_stock/models/sale_order.py):
//   _compute_purchase_order_count :10-12 (only a super() call)
//   _get_purchase_orders         :14-15 (super() | stock_reference_ids.purchase_ids)
//
// The ORM compute, its dependencies and the searches stay in the caller.

import { mergeIds } from './ids';

/**
 * _get_purchase_orders: the purchase orders of the sale order lines plus the
 * purchase orders of its stock references. A recordset union keeps the first
 * occurrence order and drops duplicates.
 */
export function mergePurchaseOrders(
  purchaseOrderIds: readonly bigint[],
  stockReferencePurchaseOrderIds: readonly bigint[],
): bigint[] {
  return mergeIds(purchaseOrderIds, stockReferencePurchaseOrderIds);
}

/** _compute_purchase_order_count: len(_get_purchase_orders()). */
export function computePurchaseOrderCount(
  purchaseOrderIds: readonly bigint[],
  stockReferencePurchaseOrderIds: readonly bigint[],
): number {
  return mergePurchaseOrders(purchaseOrderIds, stockReferencePurchaseOrderIds).length;
}
