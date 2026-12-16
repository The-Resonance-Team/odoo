// Public entry point: pure ports of Odoo 20 sale_stock bridges between
// sale.order / sale.order.line and stock.move, stock.picking, account.move and
// product.template. Implementation lives in lib/ and is private
// (packages/README.md). The ORM wiring, views, data, report SQL, controllers,
// wizards and DML are not ported.
// docs/diff/sale-stock.md maps every method to ported, unknown or out of scope.

export type {
  DeliveryStatus,
  DeliveryStatusInput,
  DeliveryStatusLine,
  DomainTerm,
  LateAvailabilityPicking,
  LateAvailabilitySearchPicking,
  PickingDateFields,
  PortalReturnInput,
  ShippingPartnerPicking,
  ShippingPartnerWarning,
} from './lib/sale-order';
export {
  computeDeliveryDate,
  computeDeliveryStatus,
  computeEffectiveDate,
  computeInvoiceDeliveryDate,
  computeLateAvailability,
  computePartnerShippingWarning,
  isPortalReturnAllowed,
  searchLateAvailability,
  selectExpectedDate,
  shouldClearDeliveryPartnerCompany,
} from './lib/sale-order';

export type {
  WarehouseCheckInput,
  WarehouseCheckLine,
  WarehouseCheckOrder,
  WarehouseCheckResult,
  WarehouseComputeInput,
  WarehouseComputeResult,
} from './lib/sale-order-warehouse';
export { checkWarehouse, computeWarehouseId } from './lib/sale-order-warehouse';

export type {
  IsMtoInput,
  LineWarehouseInput,
  QtyToDeliverInput,
  QtyToDeliverResult,
  SaleLineInvoiceStatusInput,
  StockRuleRef,
  UomRef,
} from './lib/sale-order-line';
export {
  CONSU_QTY_DELIVERED_METHOD,
  computeIsMto,
  computeLineWarehouseId,
  computeProductUpdatable,
  computeQtyDelivered,
  computeQtyToDeliver,
  computeSaleLineInvoiceStatus,
} from './lib/sale-order-line';

export type {
  ForecastMove,
  SaleLineForecast,
  SaleLineForecastInput,
} from './lib/sale-order-line-forecast';
export { computeSaleLineForecast } from './lib/sale-order-line-forecast';

export type {
  ClassifiedMoves,
  ClassifyMovesInput,
  LineQuantityUpdateInput,
  LocationFacts,
  ProcurementDateInput,
  ProcurementDates,
  ProcurementMove,
  QtyProcurementInput,
  ReturnableLineInput,
  SaleMoveFacts,
} from './lib/sale-order-line-moves';
export {
  classifyOutgoingIncomingMoves,
  computeCustomerLeadDeadline,
  computeProcurementDates,
  computeQtyProcurement,
  hasValuedMoveIds,
  isLineQuantityBelowDelivered,
  isReturnable,
} from './lib/sale-order-line-moves';

export type {
  DescriptionPickingInput,
  MoveProduct,
  MoveProcurementSaleValues,
  OrderPartnerInput,
  OriginCompanyInput,
  ProductChangeInput,
  ReturnData,
  ReturnDataInput,
  SaleLineAssignment,
  SaleLineReassignmentInput,
} from './lib/stock-move';
export {
  computeDescriptionPicking,
  computeMergeMovesDistinctFields,
  computeOrderPartnerId,
  computeOriginCompanyId,
  computePackagingUomId,
  computeReturnData,
  planSaleLineReassignment,
  selectMoveProcurementSaleValues,
  shouldClearSaleLineOnProductChange,
} from './lib/stock-move';

export type { SaleLineFromMove, SaleLineFromMoveInput } from './lib/sale-line-from-move';
export { prepareSaleLineFromMove } from './lib/sale-line-from-move';

export type {
  PickingMoveType,
  ReturnMoveDefaultValues,
  ReturnPickingDefaultValues,
  ShowLotInInvoiceInput,
} from './lib/stock-picking';
export {
  computeCustomMoveFields,
  computePickingMoveType,
  computeSaleId,
  parseReturnReasonId,
  prepareReturnMoveDefaultValues,
  prepareReturnPickingDefaultValues,
  shouldShowLotInInvoice,
} from './lib/stock-picking';

export type {
  AccountMoveDeliveryDateInput,
  ProtectedDeliveryDateTarget,
  ReinvoiceCandidateInput,
  SaleCogsMove,
} from './lib/account-move';
export {
  computeAccountMoveDeliveryDate,
  isSaleReinvoiceCandidate,
  protectedDeliveryDateTarget,
  selectSaleCogsMoveIds,
} from './lib/account-move';

export { computeReinvoicePolicy, computeServiceType } from './lib/product-template';
export { onchangeUseSecurityLead } from './lib/res-config-settings';
export { getDefaultWarehouseId } from './lib/res-users';
