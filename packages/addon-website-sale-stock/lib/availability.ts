// Pure ports of the website_sale_stock availability extensions of
// product.product, product.template and website. Source:
// odoo-old/addons/website_sale_stock (pinned 67611077d3ee). The record reads
// and the warehouse context stay in the caller.

// ---------------------------------------------------------------------------
// product.product._get_free_qty (models/product_product.py:9-17)
// ---------------------------------------------------------------------------

export interface FreeQtyByWarehouse {
  /** product.free_qty without a warehouse in context (all warehouses). */
  readonly totalFreeQty: number;
  /** product.free_qty per stock.warehouse id. */
  readonly freeQtyByWarehouse: ReadonlyMap<bigint, number>;
}

/**
 * _get_free_qty (product_product.py:9-17): the free quantity is computed with
 * warehouse_id in the context; without a warehouse the product's total free
 * quantity is used. A warehouse without quants has no free quantity.
 */
export function computeWarehouseFreeQty(
  warehouseId: bigint | null,
  quantities: FreeQtyByWarehouse,
): number {
  if (warehouseId === null) return quantities.totalFreeQty;
  return quantities.freeQtyByWarehouse.get(warehouseId) ?? 0;
}

// ---------------------------------------------------------------------------
// website._get_product_available_qty (models/website.py:11-22)
// ---------------------------------------------------------------------------

/**
 * _get_product_available_qty (website.py:11-22): the website warehouse is the
 * default when the caller passes none. Null means all warehouses.
 */
export function resolveAvailabilityWarehouseId(
  requestedWarehouseId: bigint | null,
  websiteWarehouseId: bigint | null,
): bigint | null {
  return requestedWarehouseId ?? websiteWarehouseId;
}

// ---------------------------------------------------------------------------
// sale.order._get_shop_warehouse_id (models/sale_order.py:76-88)
// ---------------------------------------------------------------------------

/**
 * _get_shop_warehouse_id (sale_order.py:76-88): shop availability checks use
 * the website warehouse, regardless of the warehouse assigned to the order;
 * null when the website has none, so all warehouses are considered.
 */
export function getShopWarehouseId(websiteWarehouseId: bigint | null): bigint | null {
  return websiteWarehouseId;
}
