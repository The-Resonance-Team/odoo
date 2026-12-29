// Pure port of Odoo 20 mrp_repair.repair.order production count.
// Source: odoo-old/addons/mrp_repair/models/repair.py (pinned 67611077d3ee):
//   _compute_production_count :12-14
// The reference_ids.production_ids recordset stays in the caller.

/** `_compute_production_count` (:12-14): the number of manufacturing orders
 *  generated from a repair order's references. */
export function computeProductionCount(productionIds: readonly bigint[]): number {
  return productionIds.length;
}
