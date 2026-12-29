// Public entry point: pure ports of Odoo 20 purchase_mrp behavior
// (mrp.bom and mrp.bom.line cost shares, mrp.production and purchase.order
// smart-button links, purchase.order.line kit quantities and merges,
// stock.move kit valuation hooks, stock.rule vendor notification and the BoM
// structure / MO overview report helpers). Implementation lives in lib/ and is
// private (packages/README.md). docs/diff/purchase_mrp.md maps every method.

// mrp.bom / mrp.bom.line (lib/mrp-bom.ts)
export type {
  BomDoneValues,
  ComponentCostShareCheckInput,
  ComponentCostShareError,
  ComponentCostShareLine,
  LineCostShareInput,
  LineDoneEntry,
  LineDoneValues,
  VariantBomLinesSummary,
} from './lib/mrp-bom';
export {
  checkComponentCostShares,
  computeCostShare,
  computeLineCostShare,
  costShareEquals,
  prepareBomDoneValues,
  prepareLineDoneValues,
  roundLastLineDone,
  selectVariantBomLines,
  summarizeVariantBomLines,
} from './lib/mrp-bom';

// mrp.production (lib/mrp-production.ts)
export type {
  MergeOrigLinksInput,
  MergeOrigMove,
  MergeOrigValues,
  One2manySetCommand,
  PurchaseOrderLineRef,
  PurchaseOrdersSelectionInput,
  ReferencePurchaseLineFacts,
} from './lib/mrp-production';
export {
  computeDocumentIterateKey,
  countPurchaseOrders,
  prepareMergeOrigLinks,
  selectPurchaseOrderIds,
} from './lib/mrp-production';

// purchase.order (lib/purchase-order.ts)
export type {
  MrpProductionSelectionLine,
  MrpProductionsSelectionInput,
  ReferenceProductionFacts,
} from './lib/purchase-order';
export { countMrpProductions, selectMrpProductionIds } from './lib/purchase-order';

// purchase.order.line kit quantities (lib/kit-quantities.ts)
export type {
  KitMoveDestsInitialDemandInput,
  KitMoveFacts,
  KitQuantitiesFromMovesInput,
  KitQuantitiesInput,
  KitQuantityFilters,
  ResolveProductUom,
} from './lib/kit-quantities';
export {
  computeKitMoveDestsInitialDemand,
  computeKitQuantities,
  computeKitQuantitiesFromMoves,
  MOVE_DESTS_KIT_FILTERS,
  PURCHASE_KIT_FILTERS,
} from './lib/kit-quantities';

// purchase.order.line selections (lib/purchase-order-line.ts)
export type {
  PreparedMoveFacts,
  PrepareQtyReceivedInput,
  QtyProcurementKitInput,
  QtyReceivedLineFacts,
  UpstreamDocument,
} from './lib/purchase-order-line';
export {
  applyKitComponentBomLines,
  computeProductionGroupId,
  computeQtyProcurement,
  computeUpstreamDocuments,
  getSaleOrderLineProduct,
  prepareQtyReceived,
} from './lib/purchase-order-line';

// stock.move (lib/stock-move.ts)
export type {
  CostRatioInput,
  CostRatioMove,
  CostRatioPurchaseLine,
  KitCostShareFacts,
  PackagingUomInput,
  QuantityFromBillInput,
} from './lib/stock-move';
export {
  applyKitCostShareToBillValue,
  applyMergedCostShare,
  applyPurchaseLineToPhantomValues,
  computeCostRatio,
  computePackagingUomId,
  computeQuantityFromBill,
} from './lib/stock-move';

// stock.rule (lib/stock-rule.ts)
export type { VendorNotificationInput, VendorNotificationPlan } from './lib/stock-rule';
export { planVendorNotification } from './lib/stock-rule';

// BoM structure report (lib/report-bom-structure.ts)
export type {
  BuyRouteInfo,
  BuyRouteInfoInput,
  ResupplyAvailability,
  RouteRule,
  SellerInfo,
} from './lib/report-bom-structure';
export {
  computeBuyRouteInfo,
  computeResupplyAvailability,
  isBuyRoute,
  isResupplyRules,
} from './lib/report-bom-structure';

// MO overview report (lib/report-mo-overview.ts, lib/report-mo-overview-cost.ts)
export type {
  ExtraReplenishment,
  ExtraReplenishmentMove,
  ExtraReplenishmentPoLine,
  ExtraReplenishmentsInput,
  ReplenishmentReceipt,
  ReplenishmentReceiptInput,
} from './lib/report-mo-overview';
export {
  computeExtraReplenishments,
  computeReplenishmentReceipt,
  formatExtraReplenishment,
} from './lib/report-mo-overview';
export type {
  DocInDoneInput,
  MoCostPurchaseLine,
  PoPriceInput,
  ReplenishmentMoCostInput,
  SellerResupplyData,
  SellerResupplyInfo,
  SellerResupplyInput,
} from './lib/report-mo-overview-cost';
export {
  computePoPrice,
  computeReplenishmentMoCost,
  computeSellerResupplyData,
  isDocInDone,
  selectPurchaseOrigin,
  shouldUseSellerResupply,
} from './lib/report-mo-overview-cost';
