// Pure port of the stock_dropshipping account.move.line valuation decision.
// Source: odoo-old/addons/stock_dropshipping/models/account_move_line.py
// (pinned 67611077d3ee): _use_inventory_valuation :7-13.

export interface DropshipMoveRef {
  /** stock.move._is_dropshipped(). */
  readonly isDropshipped: boolean;
}

/**
 * `_use_inventory_valuation` (:7-13): the line keeps the base decision only
 * when none of the moves behind its sale or purchase line is dropshipped
 * (`sale_line_ids.move_ids | purchase_line_id.move_ids`).
 */
export function useInventoryValuation(
  superValue: boolean,
  moves: readonly DropshipMoveRef[],
): boolean {
  return superValue && moves.every((move) => !move.isDropshipped);
}
