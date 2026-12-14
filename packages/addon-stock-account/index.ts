// Public entry point: pure ports of Odoo 20 stock_account valuation
// (stock.move, stock.quant, product, product.category, stock.lot and
// account.move.line), the account-move COGS plans and the product.value
// computes. Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/stock-account-valuation.md, stock-account-valuation-layers.md and
// stock-account-account-move.md map every method to ported, gap or out of scope.

export type { CostMethod, ValuationMode } from './lib/types';

export type { OwnerExclusionInput, QuantCostMethodInput, QuantValueInput } from './lib/stock-quant';

export {
  computeCostMethod,
  computeQuantValue,
  shouldExcludeOwnerFromValuation,
} from './lib/stock-quant';

export type {
  AccountMoveCreationInput,
  DropshipLocationsInput,
  LocationRef,
  LocationUsage,
  MoveDirectionInput,
  MoveLineValuationFacts,
  RestrictPartnerInput,
  ReturnedMoveInput,
  ValuedType,
} from './lib/stock-move-direction';

export {
  computeIsDropship,
  computeIsIn,
  computeIsOut,
  computeIsValued,
  hasInMoveLines,
  hasOutMoveLines,
  isDropshipped,
  isDropshippedReturned,
  isReturned,
  shouldCreateAccountMove,
  shouldExcludeRestrictedPartnerFromValuation,
} from './lib/stock-move-direction';

export type { RemainingValueInput } from './lib/stock-move-value';

export { computeRemainingValue } from './lib/stock-move-value';

export type {
  DeliveryPriceMove,
  DeliveryPriceUnitInput,
  DropshipPriceMove,
  PreviousCompanyValueInput,
  ReturnValueInput,
  StdPriceValueInput,
  ValuePart,
} from './lib/stock-move-price';

export {
  computePriceUnitDelivery,
  computePriceUnitDropshipped,
  getValueFromPreviousCompany,
  getValueFromReturns,
  getValueFromStdPrice,
} from './lib/stock-move-price';

export type {
  FifoStackMove,
  FifoStackValuation,
  FifoStackValuationInput,
  FifoValueInput,
  LotValuatedInput,
  ProductAvgCostInput,
  ProductValueAdjustmentInput,
  StandardProduct,
  StandardValuation,
  Tracking,
} from './lib/product-value';

export {
  computeFifoValueFromStack,
  computeLotValuated,
  computeProductAvgCost,
  computeProductValueAdjustment,
  computeProductValuePriceUnit,
  getFifoValue,
  runStandard,
} from './lib/product-value';

export type {
  AvcoMove,
  AvcoOpening,
  AvcoReplay,
  AvcoStep,
  LotStandardPriceInput,
  StandardPriceChange,
  StandardPriceChangeInput,
  StandardPriceUpdateInput,
} from './lib/product-cost';

export {
  computeLotStandardPrice,
  computeStandardPriceChange,
  computeStandardPriceUpdate,
  replayAverageCost,
} from './lib/product-cost';

export type { AvcoLotMove, AvcoState } from './lib/valuation';

export {
  applyAvcoMove,
  applyWarehouseRatio,
  computeQuantValueShare,
  runAvco,
} from './lib/valuation';

export type { FifoCandidate, FifoConsumption, FifoShortageFill } from './lib/fifo';

export { consumeFifoLayers, fillFifoShortage } from './lib/fifo';

export type {
  LotCostMethod,
  LotCostUpdate,
  LotCostUpdateInput,
  LotStandardPriceUpdateInput,
  LotValue,
  LotValueInput,
} from './lib/stock-lot';

export {
  buildLotCostUpdate,
  computeLotStandardPriceUpdate,
  computeLotValue,
} from './lib/stock-lot';

export type {
  CategoryProduct,
  CostMethodChangeInput,
  CostMethodWriteProduct,
  LotValuatedProduct,
} from './lib/product-category';

export {
  computeAngloSaxonAccounting,
  selectLotValuatedProducts,
  selectProductsForCostMethodChange,
  selectProductsForTemplateCategoryChange,
} from './lib/product-category';

export type {
  CancelCogsLine,
  CancelCogsPlan,
  CogsMoveFlag,
  CogsMoveLine,
  CogsRevaluationPlan,
  CopyDataVals,
  ExtraInvoicedLotValues,
  LotPropertyDefinition,
  MoveLineCommand,
  PostCogsInput,
  ProductValueAction,
} from './lib/account-move';

export {
  buildProductValueAction,
  extractExtraInvoicedLotValues,
  filterCopiedCogsLines,
  planCancelCogs,
  planDraftCogs,
  planPostCogs,
  selectLinesOnchangeCurrency,
  selectMovesToSetValue,
} from './lib/account-move';

export type {
  CogsCorrection,
  CogsLine,
  CogsLineVals,
  CogsOriginMove,
  CogsPlan,
  CogsSetInput,
  CogsWrite,
} from './lib/account-move-line';

export { computeCogsMoveIds, planCogsCorrection } from './lib/account-move-line';

export type { CogsQtyInput, CogsValueInput } from './lib/cogs';

export { computeCogsQty, computeCogsValue } from './lib/cogs';

export { LOT_ON_INVOICE_IMPLIED_GROUP, STOCK_LANDED_COSTS_MODULE } from './lib/res-config-settings';

export type {
  PriceUnitMove,
  PriceUnitMove as AccountMovePriceUnit,
  PriceUnitOptions,
  StockMoveState,
  ValuedQtyMove,
  ValuedQtyOptions,
} from './lib/stock-account';

export {
  computePriceUnit,
  computePriceUnit as computeAccountMovePriceUnit,
  computeValuedQty,
  computeValuedQty as computeAccountMoveValuedQty,
} from './lib/stock-account';

export { MULTI_PRODUCT_PRICE_UNIT_ERROR } from './lib/stock-account';
