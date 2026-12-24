// purchase.order extension (odoo-old/addons/sale_purchase_stock/models/purchase_order.py):
//   _compute_sale_order_count :10-12 (only a super() call)
//   _get_sale_orders         :14-15 (super() | reference_ids.sale_ids)
//
// The ORM compute and its dependencies stay in the caller.

import { mergeIds } from './ids';

/**
 * _get_sale_orders: the sale orders of the purchase lines plus the sale
 * orders of its stock references. A recordset union keeps the first
 * occurrence order and drops duplicates.
 */
export function mergeSaleOrders(
  saleOrderIds: readonly bigint[],
  referenceSaleOrderIds: readonly bigint[],
): bigint[] {
  return mergeIds(saleOrderIds, referenceSaleOrderIds);
}

/** _compute_sale_order_count: len(_get_sale_orders()). */
export function computeSaleOrderCount(
  saleOrderIds: readonly bigint[],
  referenceSaleOrderIds: readonly bigint[],
): number {
  return mergeSaleOrders(saleOrderIds, referenceSaleOrderIds).length;
}
