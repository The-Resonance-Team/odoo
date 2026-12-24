// Public entry point: pure ports of Odoo 20 project_mrp_account
// (project <-> MRP analytic bridges). Implementation lives in lib/ and is
// private (packages/README.md). ORM writes, window action opening,
// _perform_analytic_distribution, UoM/date resolution and the ValidationError
// raises are not ported; docs/diff/project_mrp_account.md maps every method to
// ported, out of scope or unknown.

// mrp.production (lib/mrp-production.ts)
export type {
  AnalyticAccountsActionInput,
  AnalyticAccountsActionValues,
  RelevantPlan,
} from './lib/mrp-production';
export {
  buildAnalyticAccountsAction,
  computeHasAnalyticAccount,
  findMissingMandatoryPlanNames,
  shouldRecomputeAnalyticOnProjectWrite,
} from './lib/mrp-production';

// mrp.workorder (lib/workorder.ts)
export {
  selectWorkorderAnalyticDistribution,
  shouldCreateMoAnalyticLines,
} from './lib/workorder';

// stock.move (lib/stock-move.ts)
export type {
  AnalyticLineValuesPatch,
  AnalyticLineValuesPatchInput,
  MandatoryPlan,
} from './lib/stock-move';
export {
  computeAnalyticLineValuesPatch,
  computeFinishedExtraCostAmount,
  computeFinishedExtraCostUnitAmount,
  findMissingMandatoryProjectPlanNames,
  isFinishedMainProductMove,
  selectFinishedExtraCostDistribution,
  selectMoveAnalyticDistribution,
  shouldValidateMandatoryPlans,
} from './lib/stock-move';

// stock.picking.type (lib/stock-picking-type.ts)
export { computeAnalyticCosts } from './lib/stock-picking-type';

// stock.rule (lib/stock-rule.ts)
export { prepareMoValsProjectPatch } from './lib/stock-rule';
