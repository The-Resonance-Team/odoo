// Pure port of the sale.order manufacturing order link.
// Source: odoo-old/addons/sale_mrp/models/sale_order.py:15-25.
// The mrp.production search is the caller's; this module filters its results.

/** The mrp.production facts the compute reads. */
export interface SaleProductionFields {
  readonly id: bigint;
  /** mrp.production.production_group_id.parent_ids. */
  readonly productionGroupParentIds: readonly bigint[];
  /** mrp.production.picking_type_id.active, false when the picking type is empty. */
  readonly pickingTypeActive: boolean;
}

/**
 * _compute_mrp_production_ids: only first-level manufacturing orders (no
 * parent production group) of an active operation type are linked to the sale
 * order.
 */
export function selectFirstLevelProductionIds(
  productions: readonly SaleProductionFields[],
): bigint[] {
  return productions
    .filter(
      (production) =>
        production.productionGroupParentIds.length === 0 && production.pickingTypeActive,
    )
    .map((production) => production.id);
}

/** mrp_production_count: len(mrp_production_ids). */
export function computeMrpProductionCount(productions: readonly SaleProductionFields[]): number {
  return selectFirstLevelProductionIds(productions).length;
}
