// Pure port of mrp_subcontracting_landed_costs/models/stock_landed_cost.py.
//
// Source: odoo-old/addons/mrp_subcontracting_landed_costs/models/
// stock_landed_cost.py:10-17 (Odoo 20 @ 67611077d3ee). The recordset browse,
// the super() chain and the landed cost computation stay with the caller:
// this function decides which moves a landed cost targets.

/**
 * One move from the `super()._get_targeted_move_ids()` result, reduced to the
 * fields the method reads.
 */
export interface TargetedMove {
  /** `move.id` */
  readonly id: number;
  /** `move.is_subcontract` (mrp_subcontracting). */
  readonly isSubcontract: boolean;
  /** `move.move_orig_ids.ids`, in recordset order. */
  readonly moveOrigIds: readonly number[];
}

/**
 * `stock.landed.cost._get_targeted_move_ids` (:10-17): a subcontract receipt
 * is replaced by the moves it originates from (the subcontracting MO's
 * finished moves), every other move is kept. Odoo accumulates into an
 * `OrderedSet`, so the result keeps first-seen order and drops duplicates.
 */
export function getTargetedMoveIds(moves: readonly TargetedMove[]): number[] {
  const targeted = new Set<number>();
  for (const move of moves) {
    if (move.isSubcontract) {
      for (const originId of move.moveOrigIds) {
        targeted.add(originId);
      }
    } else {
      targeted.add(move.id);
    }
  }
  return [...targeted];
}
