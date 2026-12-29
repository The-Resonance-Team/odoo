// Pure port of the pos_repair extension on stock.picking
// (odoo-old/addons/pos_repair/models/stock_picking.py, pinned 67611077d3ee).

import type { MaybeId } from './types';

/** A POS order line as `_create_move_from_pos_order_lines` reads it (:9-10). */
export interface PosOrderLineMoveSource {
  /** The linked sale order line id; null/undefined when the line has none. */
  readonly saleOrderLineId?: MaybeId;
  /**
   * `line.sale_order_line_id.is_repair_line`. The caller resolves the related
   * sale line; Odoo reads it from the record.
   */
  readonly saleOrderLineIsRepairLine?: boolean;
}

/**
 * `_create_move_from_pos_order_lines` (:9-10): keep POS order lines that are
 * not linked to a repair sale order line. A line is excluded only when it has a
 * sale order line and that sale order line is a repair line, so POS does not
 * create duplicate stock moves for repairs.
 */
export function filterPosOrderLinesForStockMoves<T extends PosOrderLineMoveSource>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => line.saleOrderLineId == null || !line.saleOrderLineIsRepairLine);
}
