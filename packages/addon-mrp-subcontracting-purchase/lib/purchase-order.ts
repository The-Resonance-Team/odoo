// Pure ports of Odoo 20 purchase.order subcontracting bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/purchase_order.py
//   _compute_subcontracting_resupply_picking_count :14-17
//   action_view_subcontracting_resupply            :19-20
//   _get_subcontracting_resupplies                 :22-25
//   _get_mrp_productions                           :27-30
// The _get_action_view_picking window action and ORM writes stay with the
// caller.

export interface SubcontractingResupplyMove {
  /** stock.move.is_subcontract. */
  readonly isSubcontract: boolean;
  /** move_orig_ids.production_id. */
  readonly productions: readonly {
    /** mrp.production.picking_ids. */
    readonly pickingIds: readonly bigint[];
  }[];
}

/**
 * _get_subcontracting_resupplies (purchase_order.py:22-25): the distinct
 * component resupply pickings of the productions behind subcontracted moves.
 */
export function selectSubcontractingResupplyIds(
  moves: readonly SubcontractingResupplyMove[],
): bigint[] {
  const pickingIds = new Set<bigint>();
  for (const move of moves) {
    if (!move.isSubcontract) continue;
    for (const production of move.productions) {
      for (const pickingId of production.pickingIds) pickingIds.add(pickingId);
    }
  }
  return [...pickingIds];
}

/** _compute_subcontracting_resupply_picking_count (purchase_order.py:14-17). */
export function computeSubcontractingResupplyPickingCount(
  moves: readonly SubcontractingResupplyMove[],
): number {
  return selectSubcontractingResupplyIds(moves).length;
}

/**
 * _get_mrp_productions (purchase_order.py:27-30): when
 * remove_archived_picking_types is truthy (Odoo's default), productions whose
 * picking type is inactive are excluded even if active_test is off.
 */
export function filterProductionsWithActivePickingType<
  T extends { readonly pickingTypeActive: boolean },
>(productions: readonly T[], removeArchivedPickingTypes = true): T[] {
  if (!removeArchivedPickingTypes) return [...productions];
  return productions.filter((production) => production.pickingTypeActive);
}
