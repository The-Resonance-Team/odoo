// Pure ports of Odoo 20 mrp.workcenter capacity constraints and the
// mrp.workcenter.capacity unit compute.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py:647-650,656-660.
//
// _get_capacity :437-447 is ported once, as getWorkcenterCapacity in
// mrp-workcenter.ts.

/** _positive_capacity (mrp_workcenter.py:647-650): capacity is non-negative. */
export function isCapacityNonNegative(capacity: number): boolean {
  return capacity >= 0;
}

/**
 * _compute_uom_id (mrp_workcenter.py:656-660): the product's unit, or the
 * default unit when the capacity applies to every product.
 */
export function computeCapacityUomId(
  productUomId: bigint | null,
  defaultUnitUomId: bigint,
): bigint {
  return productUomId ?? defaultUnitUomId;
}
