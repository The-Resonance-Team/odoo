// Pure ports of the Odoo 20 purchase_mrp extensions of purchase.order.
// Source: odoo-old/addons/purchase_mrp/models/purchase.py:10-54.
// Recordsets stay in the caller: order lines and productions are plain values.

/** _compute_mrp_production_count (purchase.py:19-21): len of the productions. */
export function countMrpProductions(productionIds: readonly bigint[]): number {
  return productionIds.length;
}

export interface MrpProductionSelectionLine {
  /** purchase.order.line.product_id. */
  readonly productId: bigint;
  /** purchase.order.line.state. */
  readonly state: string;
  /**
   * (line.move_dest_ids | line.move_ids.move_dest_ids)
   * .raw_material_production_id ids.
   */
  readonly destProductionIds: readonly bigint[];
}

export interface ReferenceProductionFacts {
  readonly id: bigint;
  /** production.move_raw_ids.product_id. */
  readonly moveRawProductIds: readonly bigint[];
}

export interface MrpProductionsSelectionInput {
  readonly orderLines: readonly MrpProductionSelectionLine[];
  /** purchase.reference_ids.production_ids. */
  readonly referenceProductions: readonly ReferenceProductionFacts[];
}

/**
 * _get_mrp_productions (purchase.py:23-33): the productions reached by the
 * order lines' destination moves, plus the MTSO productions whose raw
 * components include a product of a non-cancelled line that has no production
 * destination (it only shares the reference). Ids are returned in encounter
 * order, deduplicated.
 */
export function selectMrpProductionIds(input: MrpProductionsSelectionInput): bigint[] {
  const selected: bigint[] = [];
  const push = (id: bigint): void => {
    if (!selected.includes(id)) selected.push(id);
  };
  const mtsoProducts: bigint[] = [];
  for (const line of input.orderLines) {
    for (const id of line.destProductionIds) push(id);
    if (
      line.state !== 'cancel' &&
      line.destProductionIds.length === 0 &&
      !mtsoProducts.includes(line.productId)
    ) {
      mtsoProducts.push(line.productId);
    }
  }
  for (const production of input.referenceProductions) {
    if (production.moveRawProductIds.some((id) => mtsoProducts.includes(id))) {
      push(production.id);
    }
  }
  return selected;
}
