// Public entry point: pure ports of Odoo 20 pos_sale_stock bridges between
// pos.order / pos.order.line and sale.order.line, stock.picking, sale.report
// and the PoS frontend store. Implementation lives in lib/ and is private
// (packages/README.md). The ORM wiring, views, assets, translations, report
// SQL and DML are not ported. docs/diff/pos_sale_stock.md maps every method.

export type {
  PosDeliveryMove,
  PosDeliveryOrder,
  PosLineDeliveredQty,
  PosLineDelivery,
  QtyToMoveInput,
  StockMoveRef,
} from './lib/pos-order-line';
export {
  computePosLinesQtyDelivered,
  computeQtyToMove,
  selectCancellableMoveIds,
} from './lib/pos-order-line';

export type {
  ExpectedQtyToShipLaterInput,
  NewDemandQtyInput,
  ShipLaterPosLine,
  WaitingPicking,
  WaitingPickingDecision,
  WaitingPickingMove,
} from './lib/pos-order';
export {
  computeExpectedQtyToShipLater,
  computeNewDemandQty,
  computeQtyDeliveredForDemand,
  planWaitingPickingSync,
  shouldForceCreatePickingRealTime,
} from './lib/pos-order';

export { computeSaleOrderPosDataFields } from './lib/sale-order';

export type {
  ConvertedLotItems,
  ConvertedMoveLine,
  PosDeliveredLine,
  ProcurementPosLine,
  QtyProcurementExtensionInput,
  SaleLinePosDeliveredInput,
} from './lib/sale-order-line';
export {
  computePosLineQty,
  computeQtyProcurementExtension,
  computeReadConvertedLotItems,
  computeSaleLinePosDeliveredQty,
} from './lib/sale-order-line';

export type { UntaxedDeliveredAmountInput } from './lib/sale-report';
export {
  appendPosReportGroupby,
  computeCaseValueOrOne,
  computeUntaxedDeliveredAmount,
} from './lib/sale-report';

export type { UnreservePosLineInput } from './lib/stock-picking';
export { shouldUnreservePosLine } from './lib/stock-picking';

export type {
  CreatedSplitLine,
  LoadedLotsInput,
  LoadedLotsPlan,
  LotAssignment,
  PackLotLine,
  PosLoadState,
  SplitPlan,
  SplitPlanInput,
  SplittedPosLine,
} from './lib/pos-store';
export {
  initPosLoadState,
  planLoadedLots,
  planSplitSaleOrderLine,
  POS_LOAD_STATE_DEFAULTS,
} from './lib/pos-store';

export { resolveOrderShippingDate } from './lib/pos-order-line-model';
