// Public entry point: pure ports of Odoo 20 stock_account valuation
// behavior for stock.move, stock.quant, product, product.category and
// stock.lot. Implementation lives in lib/ and is private (packages/README.md).
// Views, data, report SQL, accounting entries and ORM/DML are not ported.
//
// Odoo 20 replaced stock.valuation.layer with stock.move.value and the
// product.value history; see docs/diff/stock-account-valuation.md and
// docs/diff/stock-account-valuation-layers.md.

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

export type { RemainingValueInput, ValuedQtyInput } from './lib/stock-move-value';
export { computeRemainingValue, computeValuedQty } from './lib/stock-move-value';

export type {
  DeliveryPriceMove,
  DeliveryPriceUnitInput,
  DropshipPriceMove,
  PriceUnitInput,
  PriceUnitMove,
  PreviousCompanyValueInput,
  ReturnValueInput,
  StdPriceValueInput,
  ValuePart,
} from './lib/stock-move-price';
export {
  computePriceUnit,
  computePriceUnitDelivery,
  computePriceUnitDropshipped,
  getValueFromPreviousCompany,
  getValueFromReturns,
  getValueFromStdPrice,
} from './lib/stock-move-price';

export type {
  DeliveryMove,
  PriceUnitProduct,
  ValueFromPreviousCompanyInput,
  ValueFromReturnsInput,
  ValueFromStdPriceInput,
} from './lib/price-unit';
export {
  computeValueFromPreviousCompany,
  computeValueFromReturns,
  computeValueFromStdPrice,
} from './lib/price-unit';

export type {
  FifoStackMove,
  FifoStackValuation,
  FifoStackValuationInput,
  FifoValueInput,
  LotValuatedInput,
  ProductAvgCostInput,
  ProductValueAdjustmentInput,
  ProductValueRatioInput,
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
  computeProductValueRatio,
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

export type { AvcoLotMove, AvcoState, ProductAverageCostInput } from './lib/valuation';
export {
  applyAvcoMove,
  applyWarehouseRatio,
  computeProductAverageCost,
  computeQuantValueShare,
  runAvco,
} from './lib/valuation';

export type {
  FifoCandidate,
  FifoConsumption,
  FifoShortageFill,
  FifoStackValueInput,
} from './lib/fifo';
export { computeFifoValue, consumeFifoLayers, fillFifoShortage } from './lib/fifo';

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
