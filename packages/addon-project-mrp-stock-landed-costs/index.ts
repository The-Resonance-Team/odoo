// Public entry point: pure ports of Odoo 20 project_mrp_stock_landed_costs.
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// traversal (cost_id.target_model, move_id.production_id.project_id), the
// super() call and the account move line creation stay with the caller;
// docs/diff/project_mrp_stock_landed_costs.md maps every method to ported,
// out of scope or unknown.

export type {
  BaseValuationAdjustmentLineValues,
  LandedCostTargetModel,
  PrepareValuationAdjustmentLineValuesInput,
  ValuationAdjustmentLineValues,
} from './lib/valuation-adjustment-line';
export {
  MANUFACTURING_TARGET_MODEL,
  prepareValuationAdjustmentLineValues,
  shouldApplyManufacturingAnalyticDistribution,
} from './lib/valuation-adjustment-line';
