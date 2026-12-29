// Pure port of Odoo 20 mrp_repair.mrp.production repair count and repair order
// collection.
// Source: odoo-old/addons/mrp_repair/models/production.py (pinned 67611077d3ee):
//   _compute_repair_count :10-13
//   _get_repair_orders    :15-17
// The move_dest_ids and reference_ids.move_ids recordsets stay in the caller.

/**
 * `_get_repair_orders` (:15-17): the union of the production's destination
 * moves and its reference moves' repair orders, de-duplicated. Odoo returns a
 * recordset, so duplicates collapse.
 */
export function getRepairOrderIds(
  moveDestRepairIds: readonly (bigint | null)[],
  referenceMoveRepairIds: readonly (bigint | null)[] = [],
): bigint[] {
  const seen = new Set<bigint>();
  const result: bigint[] = [];
  for (const id of [...moveDestRepairIds, ...referenceMoveRepairIds]) {
    if (id === null) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/** `_compute_repair_count` (:10-13): the number of source repairs. */
export function computeRepairCount(repairIds: readonly bigint[]): number {
  return repairIds.length;
}
