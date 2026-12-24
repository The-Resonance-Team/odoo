// Pure ports of Odoo 20 mrp_landed_costs.stock_landed_cost adjustments.
// Source: odoo-old/addons/mrp_landed_costs/models/stock_landed_cost.py.
// The ORM fields, onchange wiring, action dict and super() calls stay in the
// caller; these functions return the computed values and decisions.

/** The target model selection value added by mrp_landed_costs. */
export const MRP_LANDED_COST_TARGET_MANUFACTURING = 'manufacturing' as const;

export type MrpLandedCostTargetModel = 'manufacturing' | (string & {});

/**
 * _onchange_target_model (stock_landed_cost.py:19-23): switching away from
 * manufacturing clears the selected manufacturing orders. The super() call is
 * the caller's responsibility.
 */
export function shouldClearMrpProductionIds(targetModel: string): boolean {
  return targetModel !== MRP_LANDED_COST_TARGET_MANUFACTURING;
}

/** A finished/byproduct move reference carried by a manufacturing order. */
export interface MrpLandedCostMove {
  readonly id: bigint;
  /** mrp move cost_share; falsy (0 / null) means no landed-cost share. */
  readonly costShare: number | null;
}

export interface TargetedMoveIdsInput {
  /** Move ids returned by super()._get_targeted_move_ids(). */
  readonly baseMoveIds: readonly bigint[];
  /** mrp_production_ids.move_finished_ids. */
  readonly finishedMoveIds: readonly bigint[];
  /**
   * mrp_production_ids.move_byproduct_ids. Only moves with no cost share are
   * excluded (Odoo filters `not move.cost_share`).
   */
  readonly byproductMoves: readonly MrpLandedCostMove[];
}

/**
 * _get_targeted_move_ids (stock_landed_cost.py:25-30): targeted moves are the
 * base moves plus finished moves of the selected manufacturing orders, minus
 * byproduct moves that carry no cost share. Order preserves first appearance.
 */
export function computeTargetedMoveIds(input: TargetedMoveIdsInput): bigint[] {
  const excluded = new Set<bigint>();
  for (const move of input.byproductMoves) {
    if (!move.costShare) {
      excluded.add(move.id);
    }
  }
  const seen = new Set<bigint>();
  const result: bigint[] = [];
  for (const id of [...input.baseMoveIds, ...input.finishedMoveIds]) {
    if (excluded.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    result.push(id);
  }
  return result;
}

/** _compute_mrp_productions_count (stock_landed_cost.py:36-39): len(mrp_production_ids). */
export function computeMrpProductionsCount(mrpProductionIds: readonly bigint[]): number {
  return mrpProductionIds.length;
}
