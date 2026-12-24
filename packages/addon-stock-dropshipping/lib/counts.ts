// Pure ports of the dropship picking counters shared by purchase and sale.
// Source: odoo-old/addons/stock_dropshipping/models/purchase.py:16-21 and
// models/sale.py:13-18 (pinned 67611077d3ee).

export interface PickingCounts {
  /** The base count with the dropship pickings removed. */
  readonly regularCount: number;
  /** Dropship pickings among the picking ids. */
  readonly dropshipCount: number;
}

/**
 * `PurchaseOrder._compute_incoming_picking_count` (purchase.py:16-21) and
 * `SaleOrder._compute_picking_ids` (sale.py:13-18): the base compute counts
 * every picking, then this addon moves the dropship ones out of the incoming
 * or delivery count into its own dropship count.
 */
export function computePickingCounts(
  superCount: number,
  pickingIsDropship: readonly boolean[],
): PickingCounts {
  const dropshipCount = pickingIsDropship.filter(Boolean).length;
  return { regularCount: superCount - dropshipCount, dropshipCount };
}
