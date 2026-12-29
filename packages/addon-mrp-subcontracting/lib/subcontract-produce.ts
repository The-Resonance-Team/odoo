// Pure port of the mrp_subcontracting `_subcontracted_produce` plan.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_picking.py:155-207
// (pinned 67611077d3ee). The MO create, confirm, date and assign stay with the
// caller.

export interface SubcontractProduceDetail {
  readonly moveId: bigint;
  readonly companyId: bigint;
  readonly productQty: number;
  readonly quantity: number;
  /** move.uom_id.compare(quantity, 0), caller-resolved. */
  readonly compareToZero: number;
  readonly hasOrigProduction: boolean;
  /** len(move.move_orig_ids.move_dest_ids). */
  readonly origMoveDestCount: number;
  /** move.move_orig_ids[0].production_id. */
  readonly origProductionId: bigint | null;
  /** move.move_orig_ids[0].product_qty. */
  readonly origProductionQty: number;
}

export interface SubcontractProduceGroup {
  readonly companyId: bigint;
  readonly moveIds: readonly bigint[];
}

export interface SubcontractProduceSplit {
  readonly moveId: bigint;
  readonly productionId: bigint;
  readonly originalQty: number;
  readonly quantity: number;
}

export interface SubcontractProducePlan {
  /** False when Odoo returns early: an orig production with a single dest. */
  readonly complete: boolean;
  readonly splits: readonly SubcontractProduceSplit[];
  readonly groups: readonly SubcontractProduceGroup[];
}

/**
 * _subcontracted_produce (stock_picking.py:155-207): for every move, split the
 * linked production when it has several destinations, abort when it has a
 * single one, skip a non-positive quantity, and group the MO values by
 * company. The MO create, confirm and assign stay with the caller.
 */
export function planSubcontractProduce(
  details: readonly SubcontractProduceDetail[],
): SubcontractProducePlan {
  const splits: SubcontractProduceSplit[] = [];
  const moveIdsByCompany = new Map<bigint, bigint[]>();
  for (const detail of details) {
    if (detail.hasOrigProduction) {
      if (detail.origMoveDestCount > 1) {
        if (detail.origProductionId !== null) {
          splits.push({
            moveId: detail.moveId,
            productionId: detail.origProductionId,
            originalQty: detail.origProductionQty,
            quantity: detail.productQty || detail.quantity,
          });
        }
        continue;
      }
      return { complete: false, splits: [], groups: [] };
    }
    if (detail.compareToZero <= 0) continue;
    const moveIds = moveIdsByCompany.get(detail.companyId);
    if (moveIds) moveIds.push(detail.moveId);
    else moveIdsByCompany.set(detail.companyId, [detail.moveId]);
  }
  const groups = [...moveIdsByCompany].map(([companyId, moveIds]) => ({ companyId, moveIds }));
  return { complete: true, splits, groups };
}
