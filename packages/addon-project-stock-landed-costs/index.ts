// Public entry point: the pure port of Odoo 20 project_stock_landed_costs
// (analytic distribution on landed-cost account move lines). Implementation
// lives in lib/ and is private (packages/README.md). ORM, recordsets, the
// super() call and the analytic distribution lookup stay with the caller;
// docs/diff/project_stock_landed_costs.md maps every method to ported, gap or
// out of scope.

export type {
  LandedCostMoveLineValues,
  PrepareLandedCostMoveLineValuesInput,
} from './lib/stock-landed-costs';
export {
  LANDED_COST_TARGET_MODEL_PICKING,
  prepareLandedCostMoveLineValues,
  shouldApplyProjectAnalyticDistribution,
} from './lib/stock-landed-costs';
