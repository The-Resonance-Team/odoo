// Public entry point: pure ports of Odoo 20 purchase_stock behavior
// (purchase.order, purchase.order.line, stock.move valuation, stock.picking,
// stock.warehouse and its orderpoints, stock.rule buying, product suggestions
// and res.partner on-time rate). Implementation lives in lib/ and is private
// (packages/README.md). Views, data, report SQL, controllers, wizards and
// ORM/DML are not ported; docs/diff/purchase-stock.md maps every method.

export type {
  PickingFacts,
  ReceiptStatus,
  PromisedLine,
  DashboardPurchase,
  DashboardOtd,
  DestinationLocationInput,
  FinalLocationInput,
  PickingTypeCandidate,
  PickingTypeCompanyInput,
} from './lib/purchase-order';
export {
  computeEffectiveDate,
  computeIsShipped,
  computeReceiptStatus,
  computeDestAddressId,
  computeDatePromised,
  applyDatePromisedOnchange,
  computeDashboardOtd,
  getDestinationLocation,
  selectFinalLocation,
  selectPickingType,
  shouldResetPickingType,
  computeMoveSequences,
} from './lib/purchase-order';

export type {
  QtyReceivedMethodLine,
  PoLineMove,
  ReceivedMove,
  ReceivedQuantityInput,
  ForecastedIssueLine,
  MoveDateUpdate,
  MoveDateUpdateResult,
  DatePlannedUpdateInput,
} from './lib/purchase-order-line-received';
export {
  computeQtyReceivedMethod,
  selectPoLineMoves,
  computeQtyReceived,
  computeForecastedIssue,
  updateMoveDates,
  decideDatePlannedUpdate,
} from './lib/purchase-order-line-received';

export type {
  AdjustUomInput,
  MoveDest,
  PreparedStockMove,
  PrepareStockMovesInput,
  StockMovePriceUnitInput,
  ProcurementMove,
  ChainMoveFacts,
} from './lib/purchase-order-line-moves';
export {
  adjustUomQuantities,
  computeMoveDestsInitialDemand,
  prepareStockMoves,
  computeStockMovePriceUnit,
  computeQtyProcurement,
  classifyOutgoingIncomingMoves,
} from './lib/purchase-order-line-moves';

export type {
  LinePicking,
  PickingSelectionInput,
  PickingSelection,
} from './lib/purchase-order-line-picking';
export { selectPickingForLine } from './lib/purchase-order-line-picking';

export type {
  OrderpointPickingTypeInput,
  AccountMoveLineBalanceInput,
  GroupRfqInput,
  GroupRfqResult,
  CandidateLine,
  CandidateValues,
  CandidateProduct,
} from './lib/purchase-order-line-values';
export {
  checkOrderpointPickingType,
  computeAccountMoveLineBalance,
  adjustDatePlannedForGroupRfq,
  selectCandidateLine,
} from './lib/purchase-order-line-values';

export type {
  OriginCompanyInput,
  SellerDescription,
  DescriptionPickingInput,
  SynchMoveFacts,
  SynchOrderLineValues,
  SynchOrderResult,
  MoveSplitInput,
  MoveSplitValues,
} from './lib/stock-move';

export type {
  UpstreamLine,
  UpstreamDocument,
  PurchaseReturnInput,
  PurchaseChainInput,
  DatePlannedMove,
} from './lib/stock-move-chain';
export {
  computeOriginCompanyId,
  computePackagingUomId,
  shouldComputePartnerId,
  computeDescriptionPicking,
  buildSynchOrderLineValues,
  shouldIgnorePolPrice,
  prepareMoveSplitVals,
} from './lib/stock-move';

export {
  selectUpstreamDocuments,
  getSourceDocument,
  isPurchaseReturn,
  findPurchaseLineAndPartner,
  selectPurchaseLinesForDate,
} from './lib/stock-move-chain';

export type {
  ValuationPart,
  BillLineFacts,
  CandidateMove,
  AccountMoveValuationInput,
  QuotationValuationInput,
} from './lib/stock-move-valuation';
export {
  computeValueFromBill,
  computeQuantityFromBill,
  computeValueFromAccountMove,
  computeValueFromQuotation,
} from './lib/stock-move-valuation';

export type {
  DaysToArriveInput,
  SearchCondition,
  ReturnMoveValuesInput,
} from './lib/stock-picking';
export {
  computeDaysToArrive,
  computeDelayPass,
  mapDaysToArriveSearch,
  mapDelayPassSearch,
  propagateReturnPartner,
  prepareReturnMoveValues,
} from './lib/stock-picking';

export type { BuyToResupplyInput, BuyRuleValuesInput, BuyRuleValues } from './lib/stock-warehouse';
export {
  computeBuyToResupply,
  computeBuyRouteWarehouseIds,
  buildBuyRuleValues,
  computeAllRouteIds,
  renameBuyRule,
} from './lib/stock-warehouse';

export type {
  VendorOrderpoint,
  PoHistoryLine,
  OrderpointUom,
  LotMoveLine,
  DefaultRouteResult,
} from './lib/stock-orderpoint';
export {
  computeDaysToOrder,
  computeShowSupplier,
  computeSupplierRoute,
  computeEffectiveVendor,
  filterEffectiveVendorOrderpoints,
  filterAvailableVendorOrderpoints,
  getPoHistoryProductIds,
  computeShowSupplyWarning,
  selectDefaultRoute,
  accumulateOrderpointQuantityInProgress,
  computeLotPurchaseOrders,
} from './lib/stock-orderpoint';

export type {
  DelayDescriptionEntry,
  DelayKey,
  LeadDaysInput,
  LeadDaysResult,
  SellerCriteria,
} from './lib/stock-rule';
export {
  computePickingTypeCodeDomain,
  onchangeActionLocationSrc,
  addReceptionRoute,
  filterWarehouseRoutes,
  isValidResupplyRoute,
  getNonPushPullRuleActions,
  computeLeadDays,
  supplierSearchPlan,
} from './lib/stock-rule';

export type {
  MergeableProcurement,
  MergeableValues,
  MergedProcurement,
  SellerUomInfo,
  UpdatePoLineInput,
  UpdatePoLineValues,
  PoDateRangeInput,
} from './lib/stock-rule-buy';
export {
  groupProcurementsToMerge,
  mergeProcurements,
  updatePurchaseOrderLineValues,
  computePurchaseOrderDate,
  computePoDateRange,
} from './lib/stock-rule-buy';

export type { BuyRouteWarning, SuggestedQuantityInput } from './lib/product-suggest';
export {
  getBuyRouteWarning,
  computeSuggestedQuantity,
  filterProductsBySuggestedQuantity,
  computeSuggestEstimatedPrice,
  adjustToDateForSuggestion,
} from './lib/product-suggest';

export type { MonthlyDemandRange, MonthlyDemandMove } from './lib/product-demand';
export {
  getMonthlyDemandRange,
  computeMonthlyDemandFactor,
  matchesMonthlyDemandLocation,
  computeMonthlyDemand,
  computeRoutesActions,
} from './lib/product-demand';

export type {
  LocationRef,
  PoLineGroup,
  PurchaseHistoryLine,
  SellerInfo,
  SetSupplierInput,
  SetSupplierPlan,
} from './lib/product-supplier';
export {
  accumulatePurchaseLineQuantityInProgress,
  computeLastPurchaseDate,
  computeShowSetSupplierButton,
  computeSupplierDisplayName,
  formatSellerInfoDisplayName,
  planSetSupplier,
} from './lib/product-supplier';

export type { OnTimeOrderLine, OnTimeMove, NameSearchEntry } from './lib/res-partner';
export {
  computeOnTimeRate,
  sortNameSearchVendors,
  computeHighlightedDisplayName,
} from './lib/res-partner';

export { computeIsInstalledSale } from './lib/res-config-settings';
export { computeShowVendor } from './lib/stock-replenish-mixin';
export { computeCogsMoveIds } from './lib/account-move-line';
