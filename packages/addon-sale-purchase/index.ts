// Public entry point: pure ports of Odoo 20 sale_purchase behavior (the
// sale-side bridges to purchase: subcontracting service tracking, generated
// purchase orders and their lines, and cancellation activities).
// Implementation lives in lib/ and is private (packages/README.md). Views,
// data, report SQL, controllers, wizards and ORM/DML are not ported;
// docs/diff/sale-purchase.md maps every method.

export type {
  CopiedServiceTrackingInput,
  PurchaseOkInput,
  ServiceTrackingInput,
} from './lib/product-template';
export {
  checkVendorForSubcontract,
  computeCopiedServiceTracking,
  computePurchaseOk,
  computeServiceTracking,
  getSaleableTrackingTypes,
  SUBCONTRACT_VENDOR_REQUIRED,
} from './lib/product-template';

export type { ActionPlanRecord } from './lib/action';

export type {
  DestAddressInput,
  PurchaseLineSaleLink,
  SaleOrderCount,
  SaleOrderPurchaseLines,
} from './lib/purchase-order';
export {
  computeDestAddressId,
  computeSaleActivityUserId,
  computeSaleOrderCount,
  groupPurchaseLinesBySaleOrder,
  planSaleOrdersAction,
  shouldSetDestAddress,
} from './lib/purchase-order';

export type {
  PurchaseDateOrderInput,
  PurchaseLineDatePlannedInput,
  PurchaseLineQuantityInput,
  PurchaseServicePriceAndTaxes,
  PurchaseServicePriceAndTaxesInput,
  PurchaseServiceSeller,
  SaleLinePurchaseDescriptionInput,
} from './lib/purchase-line';
export {
  computePurchaseDateOrder,
  computePurchaseLineDatePlanned,
  computePurchaseLineDescription,
  computePurchaseLineQuantity,
  computePurchaseServicePriceAndTaxes,
} from './lib/purchase-line';

export type {
  PurchaseQuantityIncrease,
  PurchaseQuantityIncreaseAction,
  PurchaseQuantityIncreaseInput,
  PurchaseServiceGenerationInput,
  PurchaseServiceMatchInput,
  PurchaseServiceWarning,
  PurchaseServiceWarningInput,
  QuantityChangeClassification,
  QuantityChangeLine,
} from './lib/purchase-service';
export {
  classifyPurchaseQuantityIncrease,
  classifyQuantityChanges,
  computePurchaseOrderOrigin,
  computePurchaseServiceMatchError,
  computePurchaseServiceWarning,
  NO_VENDOR_MESSAGE_PREFIX,
  ORDERED_QUANTITY_DECREASED_MESSAGE,
  ORDERED_QUANTITY_DECREASED_TITLE,
  planPurchaseServiceGeneration,
} from './lib/purchase-service';

export type {
  PurchaseLineActivityFields,
  PurchaseLineActivityFilter,
  PurchaseOrderSaleLines,
  PurchaseOrderCountInput,
} from './lib/sale-order';
export {
  computePurchaseActivityUserId,
  computePurchaseOrderCount,
  groupSaleLinesByPurchaseOrder,
  matchesCancelActivityPurchaseLine,
  planPurchaseOrdersAction,
} from './lib/sale-order';
