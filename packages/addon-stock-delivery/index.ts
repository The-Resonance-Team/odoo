// Public entry point: pure ports of Odoo 20 stock_delivery. Implementation
// lives in lib/ and is private (packages/README.md). Views, reports, data,
// i18n, assets, the wizards' records, the provider API calls and ORM/DML are
// not ported; docs/diff/stock_delivery.md maps every method to ported,
// unknown or out of scope.

export type {
  DeliveryCommodity,
  DeliveryCommodityInput,
  DeliveryPackage,
  DeliveryPackageInput,
  PackageTypeDimensions,
} from './lib/delivery-request';
export { buildDeliveryCommodity, buildDeliveryPackage } from './lib/delivery-request';

export type {
  BaseOnRuleShippingPlan,
  CommodityFromLineInput,
  FixedShippingResult,
  OrderPackagesInput,
  PackagesPlan,
  PackageTypeForPacking,
  PickingBulkSource,
  PickingPackageSource,
  PickingPackagesInput,
} from './lib/delivery-carrier';
export {
  buildFixedShippingResults,
  computeCommodityFromLine,
  computeCommodityQuantity,
  computeCommodityUnitPrice,
  computeFixedTrackingLink,
  computePackageWeights,
  computeProductCost,
  getDeliveryDocPrefix,
  getDeliveryLabelPrefix,
  getReturnLabelPrefix,
  planBaseOnRuleShipping,
  planPackagesFromOrder,
  planPackagesFromPicking,
  resolveCarrierMethod,
} from './lib/delivery-carrier';

export type {
  CarrierExceptionAction,
  CarrierExceptionNoteInput,
  CarrierPropagationPlan,
  ConfirmationEmailPicking,
  EstimatedWeightMove,
  NextTransfer,
  PayOnDeliveryHookPlan,
  PendingPaymentPicking,
  PickingMoveWeight,
  ReturnMove,
} from './lib/stock-picking';
export {
  buildCarrierExceptionNote,
  classifyCarrierException,
  computeEstimatedWeight,
  computeIsReturnPicking,
  computePickingWeight,
  parseMultipleCarrierTracking,
  planCarrierPropagation,
  planConfirmationEmailCarrierStep,
  planPayOnDeliveryHook,
  selectPendingPaymentOrderIds,
  selectPendingPaymentPickings,
} from './lib/stock-picking';

export type {
  AddDeliveryCostPlan,
  AutoprintReportPlan,
  CompanyCarrier,
  DeliveryLine,
  DomainFragment,
} from './lib/stock-picking-fields';
export {
  buildPossibleBatchesCarrierDomain,
  buildPossiblePickingsCarrierDomain,
  buildReturnLabelDomain,
  buildSaleDeliveryLineValues,
  checkAutoBatchableWeight,
  computeAutoBatchDescription,
  computeCarrierName,
  computeCarrierResetValues,
  planAddDeliveryCostToSo,
  planAutoprintReportActions,
  selectCompanyCarrierIds,
  selectMatchingDeliveryLineIds,
  shouldComputeCarrierTrackingUrl,
  shouldGenerateCommercialInvoice,
} from './lib/stock-picking-fields';

export type {
  CancelledShipment,
  MoveGraphNode,
  RelatedPickingTracking,
  RelatedPickingsInput,
  TrackingLink,
  TrackingRefWritePlan,
  TrackingUrlPlan,
} from './lib/stock-picking-delivery';
export {
  buildShipmentMessage,
  buildTrackingLinksMessage,
  collectRelatedPickingIds,
  planCancelledShipments,
  planOpenTrackingUrl,
  planTrackingRefWrites,
  shouldZeroExactPrice,
} from './lib/stock-picking-delivery';

export type { NewPickingCarrierInput, ReturnDataInput } from './lib/stock-move';
export {
  computeAssignPickingKeys,
  computeMoveWeight,
  planNewPickingCarrierValues,
  planReturnShippingLabel,
} from './lib/stock-move';

export type {
  AggregatedProductLine,
  MoveLineSalePricePlan,
  PackageCarrierTypePlan,
  PackageCarrierTypeResult,
  PutInPackContextPlan,
  WaveCarrierDomain,
} from './lib/stock-move-line';
export {
  buildWaveCarrierDomain,
  checkExistingWaveCarrier,
  checkNewPotentialLineCarrier,
  computePackShippingWeight,
  enrichAggregatedLinesWithHsCode,
  planMoveLineSalePrice,
  planPutInPackContext,
  recordsetsEqual,
  resolvePackageCarrierType,
  shouldSetPackage,
} from './lib/stock-move-line';

export {
  computePostPutInPackShippingWeight,
  computeWeightIsKg,
  computeWeightUomRounding,
  selectPackageMoveLineIndices,
} from './lib/stock-package';

export { computeShipperPackageCode, splitPackagesByCarrier } from './lib/stock-package-type';

export { appendBatchGroupByCarrierKey } from './lib/stock-picking-type';

export {
  checkLineAutoMergeableWeight,
  checkPickingAutoMergeableWeight,
} from './lib/stock-picking-batch';

export type { DeliveryLineValues, PendingDeliveryPicking } from './lib/sale-order';
export {
  computeShowShipButton,
  filterProtectedFields,
  planDeliveryLineCreate,
  planSetDeliveryLineCarrier,
  resolveProcurementRoutes,
} from './lib/sale-order';

export { computeVariantCountryOfOrigin, computeVariantHsCode } from './lib/product';

export type {
  AttachmentDomainClause,
  PrintJobPlan,
  RenderQwebPdfPlan,
} from './lib/ir-actions-report';
export {
  SHIPPING_DOCS_REPORT,
  SHIPPING_LABELS_REPORT,
  buildChatterAttachmentDomain,
  isShippingReport,
  planPrintJobs,
  planRenderQwebPdf,
} from './lib/ir-actions-report';

export { computeInvoicingMessage } from './lib/choose-delivery-carrier';

export type { ActionProceedPlan, PayOnDeliveryPicking } from './lib/pay-on-delivery';
export {
  computeAmountToCollect,
  findMixedCurrencyError,
  planActionProceed,
  selectPayOnDeliveryOrderIds,
} from './lib/pay-on-delivery';

export type { PackageWeightWarning, PutInPackShippingWeightInput } from './lib/put-in-pack';
export {
  checkPackageMaxWeight,
  computePutInPackShippingWeight,
  mergePutInPackContext,
} from './lib/put-in-pack';

export type { PackageLabelValuesInput, PackageLabelValuesPlan } from './lib/package-label-layout';
export { countRoundingDecimals, planPackageLabelValues } from './lib/package-label-layout';

export { addHsCodeToLabelValues } from './lib/product-label-layout';

export type {
  ReturnDialogLine,
  ReturnLabelDialogProps,
  ReturnLabelInfoProps,
} from './lib/return-order-dialog';
export {
  getShippingLabelUrl,
  planReturnLabelDialogProps,
  planReturnLabelInfoProps,
} from './lib/return-order-dialog';
