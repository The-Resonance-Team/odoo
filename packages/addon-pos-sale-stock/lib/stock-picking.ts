// Pure ports of the Odoo 20 pos_sale_stock extension of stock.picking.
// Source: odoo-old/addons/pos_sale_stock/models/stock_picking.py (pinned
// 67611077d3ee). The move creation, the unreserve write and the picking logic
// stay in the caller; this function decides which PoS lines are unreserved.

// ---------------------------------------------------------------------------
// _create_move_from_pos_order_lines (stock_picking.py:9-18)
// ---------------------------------------------------------------------------

export interface UnreservePosLineInput {
  /** line.order_id.shipping_date. */
  readonly shippingDate: Date | null;
  /** line.order_id.config_id.warehouse_id. */
  readonly orderWarehouseId: bigint | null;
  /** line.sale_order_line_id.move_ids.location_id.warehouse_id, one per move. */
  readonly moveLocationWarehouseIds: readonly (bigint | null)[];
}

/**
 * _create_move_from_pos_order_lines (stock_picking.py:9-18): a PoS line is
 * unreserved when it is not shipped later and every move of its sale line
 * pulls from the PoS configuration warehouse (no move from another warehouse,
 * or from no warehouse at all). The move search and the unreserve are the
 * caller's.
 */
export function shouldUnreservePosLine(input: UnreservePosLineInput): boolean {
  if (input.shippingDate) return false;
  return input.moveLocationWarehouseIds.every(
    (warehouseId) => warehouseId === input.orderWarehouseId,
  );
}
