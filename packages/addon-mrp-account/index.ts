// Public entry point: pure ports of Odoo 20 mrp_account valuation and
// analytic bridges (mrp.production, mrp.bom, mrp.workcenter, mrp.workorder,
// stock.move, product, account.move, account.analytic.account and
// res.company). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/mrp-account.md maps every method to a
// status: ported, out of scope or unknown.

// mrp.production (lib/mrp-production.ts)
export type {
  CalPriceByproductMove,
  CalPriceFinishedMove,
  CalPriceInput,
  CalPriceResult,
  DateFinishedChangeInput,
  DateFinishedProduction,
  ExtraCostOnCreateInput,
  LabourPostingInput,
  LabourPostingLine,
  LabourPostingPlan,
  LabourWorkorder,
} from './lib/mrp-production';
export {
  canChangeDateFinished,
  computeCalPrice,
  computeExtraCostOnCreate,
  computeShowValuation,
  computeWipMoveCount,
  planLabourPosting,
} from './lib/mrp-production';

// mrp.workcenter (lib/mrp-workcenter.ts)
export { computeCostsHourAccountIds } from './lib/mrp-workcenter';

// mrp.workorder (lib/mrp-workorder.ts)
export type {
  AnalyticEntry,
  AnalyticLineValues,
  AnalyticLineValuesInput,
} from './lib/mrp-workorder';
export {
  buildAnalyticLineValues,
  computeAnalyticEntry,
  shouldRedistributeAnalyticLines,
} from './lib/mrp-workorder';

// stock.move (lib/stock-move.ts)
export type {
  ChangedMove,
  FinishedMoveRef,
  KitExplosionLine,
  KitMove,
  KitPriceUnitInput,
  ProductionFinishedMoves,
  ProductionValue,
  QtyPerKitInput,
  RevaluePlan,
  ValueFromProductionInput,
} from './lib/stock-move';
export {
  computeKitPriceUnit,
  computeQtyPerKitByLine,
  computeValueFromProduction,
  planFinishedMoveRevalue,
} from './lib/stock-move';

// product (lib/product.ts)
export type {
  BomByproductLine,
  BomComponentLine,
  BomCostTemplate,
  BomOperation,
  BomPriceInput,
  KitProductRef,
  KitProductValuation,
  KitValuationSplit,
  ProductionAccountInput,
  StandardPriceFromBomInput,
} from './lib/product';
export {
  computeBomComponentsPrice,
  computeBomPrice,
  computeStandardPriceFromBom,
  selectProductionAccount,
  selectTemplatesForBomCost,
  splitKitProductValuation,
} from './lib/product';

// account.move (lib/account-move.ts)
export type { InvoicedQtyExpansionInput } from './lib/account-move';
export { computeWipProductionCount, expandInvoicedQtyPerProduct } from './lib/account-move';

// account.analytic.account (lib/analytic-account.ts)
export {
  computeBomCount,
  computeProductionCount,
  computeWorkorderCount,
} from './lib/analytic-account';

// res.company (lib/res-company.ts)
export type { ProductionCostAccountDefaultInput } from './lib/res-company';
export { computeProductionCostAccountDefault } from './lib/res-company';
