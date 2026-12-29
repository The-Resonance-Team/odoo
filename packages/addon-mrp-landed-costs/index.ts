// Public entry point: pure ports of Odoo 20 mrp_landed_costs landed-cost
// behavior for manufacturing orders (stock.landed.cost extensions). The ORM
// fields, onchange wiring, action dict and super() calls stay in the caller;
// implementation lives in lib/ and is private (packages/README.md).
// docs/diff/mrp_landed_costs.md maps every method to a status: ported, out of
// scope or unknown.

export type {
  MrpLandedCostMove,
  MrpLandedCostTargetModel,
  TargetedMoveIdsInput,
} from './lib/stock-landed-cost';
export {
  MRP_LANDED_COST_TARGET_MANUFACTURING,
  computeMrpProductionsCount,
  computeTargetedMoveIds,
  shouldClearMrpProductionIds,
} from './lib/stock-landed-cost';
