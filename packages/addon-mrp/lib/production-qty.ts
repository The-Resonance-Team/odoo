// Pure port of Odoo 20 mrp.production._compute_product_qty.
// Source: odoo-old/addons/mrp/models/mrp_production.py:478-485.
//
// The compute only assigns while the production is a draft: selecting a BoM
// copies the BoM batch size into product_qty, and clearing the BoM resets it to
// one. A quantity already tied to the same BoM is kept. Values are plain: there
// is no recordset, ORM cache or onchange state.

export interface ProductQtyInput {
  /** production.state. */
  readonly state: string;
  /** production.bom_id id, or null for the empty recordset. */
  readonly bomId: bigint | null;
  /** production._origin.bom_id id, or null. */
  readonly originBomId: bigint | null;
  /** production.bom_id.product_qty, the BoM batch size. */
  readonly bomProductQty: number;
  /** The current product_qty. */
  readonly productQty: number;
}

/**
 * _compute_product_qty (mrp_production.py:478-485): a draft production with a
 * newly selected BoM takes that BoM's batch size; a draft without a BoM
 * produces one unit; any other record keeps its quantity unchanged.
 */
export function computeProductQty(input: ProductQtyInput): number {
  if (input.state !== 'draft') return input.productQty;
  if (input.bomId !== null && input.originBomId !== input.bomId) return input.bomProductQty;
  if (input.bomId === null) return 1.0;
  return input.productQty;
}
