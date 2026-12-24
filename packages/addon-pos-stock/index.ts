// Public entry point: pure ports of Odoo 20 pos_stock behaviour.
//
// pos_stock links the Point of Sale to stock: pickings and moves per order,
// lot/serial selection, refund picking plans, closing-time valuation and the
// stock side of the PoS data loading. This package ports the pure decisions,
// values, selections, defaults and field lists of its Python and JavaScript.
// Recordsets, ORM fields, browser services, assets, QWeb views and
// translations stay with the caller. Implementation lives in lib/ and is
// private (packages/README.md); docs/diff/pos_stock.md maps every method to
// ported, gap or out of scope.

export type { OdooCommand } from './lib/common';
export {
  applyUtcOffset,
  dateToUtcMs,
  floatCompare,
  formatUtcDateTime,
  isZero,
  roundTo,
} from './lib/common';

export {
  appendFields,
  POS_ORDER_LINE_EXTRA_FIELDS,
  POS_PACK_OPERATION_LOT_DEPENDENCIES,
  POS_PACK_OPERATION_LOT_FIELDS,
  POS_PACK_OPERATION_LOT_MODEL,
  POS_PICKING_TYPE_FIELDS,
  POS_SESSION_EXTRA_FIELDS,
  POS_SESSION_EXTRA_MODELS,
  posPackOperationLotDomain,
  posPickingTypeLoadDomain,
  PRODUCT_CATEGORY_EXTRA_FIELDS,
  PRODUCT_REMOVAL_FIELDS,
  PRODUCT_TEMPLATE_EXTRA_FIELDS,
} from './lib/pos-data';

export type {
  PickingPolicy,
  ProductTemplateLoadCandidate,
  UpdateStockQuantitiesSetting,
} from './lib/config';
export {
  compareProductTemplateLoadPriority,
  computeUpdateStockAtClosing,
  computeWarehouseId,
  DEFAULT_PICKING_POLICY,
  DEFAULT_UPDATE_STOCK_QUANTITIES,
  PICKING_POLICY_SELECTION,
  pickingTypeDomain,
  sortWarehousesForConfig,
  UPDATE_STOCK_QUANTITIES_SELECTION,
} from './lib/config';

export type { ExistingLot, ProcurementValues, ProductCostInput } from './lib/order-line';
export {
  buildExistingLotsDomain,
  buildProcurementValues,
  computeProcurementDeadline,
  computeProductCost,
  formatExistingLots,
  groupTrackedLinesByProduct,
  normalizePackLotCommands,
  refundPackLotValues,
  selectMovesForProduct,
  SHOULD_UPDATE_QUANTITY_ON_PRODUCT,
  shouldProcureLine,
} from './lib/order-line';

export type { OrderPickingPlan, PickingCounts, ShippingDateUpdatePlan } from './lib/order';
export {
  computePickingCounts,
  computePosAngloSaxonPriceUnit,
  forceCreatePickingRealTime,
  isProductStorableFifoAvco,
  planOrderPicking,
  planShippingDateUpdate,
  selectLinesForClosingCost,
  selectLinesForRealTimeCost,
  shouldCreateMissingInvoicePicking,
  shouldCreatePickingRealTime,
} from './lib/order';

export type {
  RoundingDifference,
  SessionClosingOrder,
  SessionClosingPicking,
  StockValuationMove,
} from './lib/session';
export {
  buildPartialReversalLineVals,
  buildStockValuationLineVals,
  computeRoundingDifference,
  computeSessionPickingCounts,
  computeSignedProductQty,
  mergeMoveIds,
  planSessionClosingPickings,
  selectOrdersForClosingCost,
} from './lib/session';

export type {
  MoveGroup,
  MoveGroupLine,
  PickingVals,
  RefundPickingPlan,
  ReturnPickingLocation,
  ReducedMoveQty,
  RefundableLine,
  StockableLine,
  StockableLineSplit,
} from './lib/picking';
export {
  classifyStockableLines,
  computeReducedMoveQty,
  groupOrderLinesForMoves,
  isFullRefund,
  planRefundPicking,
  planReturnPickingLocation,
  preparePickingVals,
} from './lib/picking';

export type {
  OwnerAssignmentPlan,
  OwnerMoveLine,
  ReturnableQty,
  StockMoveVals,
} from './lib/picking-move';
export {
  planOwnerAssignment,
  prepareStockMoveVals,
  shouldSendConfirmationEmail,
} from './lib/picking-move';

export type { PickingTypeArchiveError, StockReportFlags } from './lib/picking-type';
export {
  buildPickingActionOverrides,
  checkPickingTypeActive,
  computeHideReservationMethod,
  hasStockReportsToPrint,
} from './lib/picking-type';

export type {
  DescriptionPickingInput,
  DescriptionPickingResult,
  ProductionLotsPlan,
} from './lib/move';
export {
  buildNewPickingValues,
  classifyMovesForLotAssignment,
  computeDescriptionPicking,
  findUomConversionIssues,
  lotLineQty,
  planProductionLots,
  prepareLinesDataDict,
  selectPickingOrder,
} from './lib/move';

export { countSchedulerTasks } from './lib/scheduler';

export type { PosPickingTypeCreateValues, PosSequenceValues } from './lib/warehouse';
export {
  computePickingTypeCreateValues,
  computePickingTypeUpdateValues,
  computePosSequenceValues,
  planMissingPosPickingTypes,
} from './lib/warehouse';

export type {
  EditedPackLotLine,
  LotLabels,
  LotTrackedPriceInput,
  PackLotLine,
  SetPackLotLinesPlan,
} from './lib/lots';
export {
  canBeMergedWith,
  computeInfoListClasses,
  computeLineScreenValues,
  computePickingTypeFirst,
  computeQuantityByLot,
  extendDataServiceOptions,
  formatPackLotLineData,
  formatPackLotLines,
  getPackLotLinesToEdit,
  hasValidProductLot,
  isAllowOnlyOneLot,
  isLotTracked,
  isTracked,
  mergePackLots,
  needsMissingLotConfirmation,
  planEditPackLotLines,
  planHandleOrderLineConfiguration,
  planLotTrackedPrice,
  planSetPackLotLines,
  selectOrderlineConfigurationBranch,
} from './lib/lots';

export type { ProductInfoBannerState } from './lib/product-info';
export { computeProductInfoBannerState } from './lib/product-info';

export type {
  ConfirmedLot,
  LotNotification,
  LotOption,
  LotSelection,
  LotSourceOption,
  SelectLotState,
} from './lib/select-lot';
export {
  applyLotSelection,
  buildSelectLotState,
  confirmLots,
  getLotSourceOptions,
  removeLotSelection,
  shouldConfirmOnKeyDown,
} from './lib/select-lot';

export type { AutomaticLotSelection, UsedLotsQuantity } from './lib/edit-lots';
export {
  computeUsedLotsQuantities,
  filterExistingLots,
  isLotExpired,
  isLotNameUsed,
  normalizeDatePickerShippingDate,
  planAutomaticLotSelection,
  planEditLotsRefundOptions,
  planLotExpiryNotifications,
  planRefundLinesDetails,
} from './lib/edit-lots';

export type { PartnerAddress, ShippingValidationError } from './lib/payment';
export {
  isShippingAddressComplete,
  optionalButtonValues,
  shouldAskForPartner,
  shouldShowTipOrder,
  validateShippingOrder,
} from './lib/payment';

export type { ReceiptLineSource } from './lib/receipt';
export { attachLotNames, computeReceiptExtraData } from './lib/receipt';

export type { InvoicedLotValues } from './lib/account';
export {
  buildInvoicedLotValues,
  buildStockLotDomain,
  computeCogsValue,
  selectAmlsForNameCompute,
} from './lib/account';
