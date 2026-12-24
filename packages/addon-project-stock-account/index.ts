// Public entry point: pure ports of Odoo 20 project_stock_account.
// Implementation lives in lib/ and is private (packages/README.md).
// The addon extends account.analytic.line, account.analytic.applicability,
// stock.picking.type and stock.move; docs/diff/project_stock_account.md maps
// every method to ported, out of scope or unknown.

export type { SelectionEntry } from './lib/analytic-line';
export {
  ANALYTIC_LINE_CATEGORY_ADDITIONS,
  extendAnalyticLineCategorySelection,
  PICKING_ENTRY_CATEGORY,
} from './lib/analytic-line';

export {
  ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS,
  extendAnalyticApplicabilityBusinessDomainSelection,
  getAnalyticApplicabilityOnDelete,
  STOCK_PICKING_BUSINESS_DOMAIN,
} from './lib/analytic-applicability';

export { ANALYTIC_COSTS_DEFAULT, computeAnalyticCosts } from './lib/stock-picking-type';

export type {
  AnalyticMoveRef,
  DomainOr,
  MandatoryAnalyticPlan,
  PickingMandatoryPlansInput,
  ProjectPlanValues,
} from './lib/stock-move';
export {
  checkPickingMandatoryPlans,
  findMissingMandatoryPlanNames,
  formatMandatoryPlansError,
  getAnalyticDistribution,
  getAnalyticMoveDomain,
  getValidMovesDomain,
  MANDATORY_ANALYTIC_PLANS_ERROR,
  prepareAnalyticLineValues,
  pythonListRepr,
  selectMovesForAnalyticCreation,
  shouldCreateAnalyticMove,
} from './lib/stock-move';
