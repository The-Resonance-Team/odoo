// Pure ports of the pos_repair extensions on sale.order.line
// (odoo-old/addons/pos_repair/models/sale_order_line.py, pinned 67611077d3ee).

import type { MaybeId } from './types';

/** A stock move as `is_repair_line` reads it (sale_order_line.py:10-14). */
export interface RepairLinkedMove {
  /** `move.repair_id`; null/undefined means the move is not from a repair. */
  readonly repairId?: MaybeId;
}

/**
 * `_compute_is_repair_line` (:12-14): a sale order line is a repair line when
 * any of its moves is linked to a repair (`move_ids.filtered(lambda m: m.repair_id)`).
 * The Odoo compute reads moves with `sudo()`; access is the caller's.
 */
export function computeIsRepairLine(moves: readonly RepairLinkedMove[]): boolean {
  return moves.some((move) => move.repairId != null);
}

/** `_load_pos_data_fields` (:17-20): the field appended to the base list. */
export const POS_REPAIR_SALE_ORDER_LINE_FIELDS = ['is_repair_line'] as const;

export function saleOrderLinePosLoadFields(base: readonly string[]): string[] {
  return [...base, ...POS_REPAIR_SALE_ORDER_LINE_FIELDS];
}
