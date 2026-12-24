// Public entry point: pure ports of Odoo 20 stock_landed_costs (the landed
// cost split allocation, the cost and adjustment line computes and checks,
// the bill-to-landed-cost creation values and the stock move / product /
// purchase extensions). Implementation lives in lib/ and is private
// (packages/README.md). Models, tables, views, data, security, mail tracking
// and ORM writes are not ported; docs/diff/stock_landed_costs.md maps every
// method to ported, gap or out of scope.

export type { SplitMethod } from './lib/split-method';
export { SPLIT_METHODS, SPLIT_METHOD_VALUES, isSplitMethod } from './lib/split-method';

export type {
  ValuationCostLine,
  ValuationLine,
  ValuationLinesInput,
  ValuationMoveInput,
  ValuationMoveValue,
} from './lib/valuation-lines';
export { buildValuationMoveValues, computeValuationLines } from './lib/valuation-lines';

export type { AdjustmentAmount, CheckSumInput } from './lib/check-sum';
export { checkAdjustmentSum } from './lib/check-sum';

export type {
  CostValidationFacts,
  LandedCostState,
  PickingAction,
  TargetModel,
} from './lib/landed-cost';
export {
  LANDED_COST_DEFAULTS,
  LANDED_COST_ORDER,
  LANDED_COST_STATES,
  ONLY_DRAFT_CAN_VALIDATE_MESSAGE,
  TARGET_MODELS,
  VALIDATED_CANNOT_CANCEL_MESSAGE,
  buildPickingAction,
  checkCanCancel,
  checkCanValidate,
  computeAllowedProductIds,
  computePickingIdsOnTargetModelChange,
  computePickingsCount,
  computeTotalAmount,
  getTargetedMoveIds,
  isNewLandedCostName,
  selectDefaultAccountJournal,
  selectTrackLogDefaultSubtype,
} from './lib/landed-cost';

export type {
  ApplyOnProductIdsInput,
  CostLineProductOnchange,
  CostLineProductOnchangeInput,
} from './lib/cost-line';
export { computeApplyOnProductIds, computeCostLineProductOnchange } from './lib/cost-line';

export type {
  AccountMoveLineValues,
  AccountMoveLinesInput,
  AccountingEntriesInput,
  AccountingEntriesPlan,
  MoveLineCommand,
} from './lib/adjustment-line';
export {
  ADJUSTMENT_LINE_DEFAULTS,
  computeAdjustmentLineName,
  computeFinalCost,
  planAccountMoveLines,
  planAccountingEntries,
  prepareAccountMoveLineValues,
} from './lib/adjustment-line';

export type { CostValidationPlan } from './lib/validation';
export {
  planCostValidation,
  selectCostsWithoutAdjustmentLines,
  selectRevaluedMoveIds,
  shouldComputeLandedCost,
  shouldCreateAccountingEntries,
  shouldCreateLandedCostAccountMove,
} from './lib/validation';

export type {
  ExtraLandedCost,
  LandedCostAdjustment,
  LandedCostDescriptionTemplates,
  StdPriceLandedCost,
  StdPriceValueInput,
  ValueFromExtraInput,
} from './lib/stock-move';
export {
  computeStdPriceValueWithLandedCosts,
  computeValueFromExtra,
  groupLandedCostsByMove,
} from './lib/stock-move';

export type {
  BillLandedCostLine,
  CostLineCommand,
  LandedCostCreateValues,
  LandedCostLineValues,
  ViewRef,
} from './lib/account-move';
export {
  buildLandedCostCreateValues,
  buildLandedCostLineValues,
  computeCatalogLineVals,
  computeLandedCostLinePriceUnit,
  computeLandedCostLineSign,
  computeLandedCostsVisible,
  computeOnchangeIsLandedCostsLine,
  computeOnchangeProductLandedCostsLine,
  selectLandedCostLines,
  selectLandedCostPickingIds,
  selectLandedCostsViews,
} from './lib/account-move';

export type { ProductTemplateWriteInput, ProductTemplateWritePlan } from './lib/product';
export { PRODUCT_LANDED_COST_USED_MESSAGE, planProductTemplateWrite } from './lib/product';

export { computePurchaseLineInvoiceVals } from './lib/purchase';
