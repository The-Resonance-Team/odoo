// Public entry point: pure ports of Odoo 20 pos_sale behavior on sale.order,
// sale.order.line, pos.order, pos.order.line, pos.config, pos.session,
// account.move and sale.report, plus the pure down payment helpers of the POS
// frontend. Implementation lives in lib/ and is private (packages/README.md).
// ORM writes, the OWL frontend components and the mail/view wiring are not
// ported; docs/diff/pos-sale.md maps every method to ported, gap or out of scope.

export type { Id, MaybeId } from './lib/types';

export type {
  CancelledDownpaymentLine,
  DownPaymentLineValues,
  DownPaymentLineValuesInput,
  PosAmountLine,
  PosInvoiceAmountLine,
  PosInvoicedLine,
  PosOrderWindowAction,
  SaleLineUnlinkCheck,
} from './lib/sale-order-pos';
export {
  actionViewPosOrder,
  computeAmountInvoiced,
  computeAmountToInvoice,
  computeAmountUnpaid,
  computeDownpaymentPriceUnit,
  computeUntaxedAmountInvoiced,
  countLinkedPosOrders,
  planCancelledDownpaymentNames,
  planSaleLineUnlink,
  prepareDownPaymentLineValues,
  prepareInvoiceLineAccountId,
} from './lib/sale-order-pos';

export type {
  ConvertedSaleLine,
  PosQtyLine,
  SaleLineConvertInput,
  SaleLineInvoiceLine,
  SaleLineQtyInvoiced,
  SaleLineQtyInvoicedInput,
  SaleLineQtyDirection,
  SaleLineReadValues,
} from './lib/sale-order-line';
export {
  SALE_ORDER_LINE_FIELDS,
  convertSaleLineQty,
  getSaleOrderFields,
  prepareQtyInvoiced,
  readConvertedSaleLines,
} from './lib/sale-order-line';

export type {
  InvoiceValsPosOrder,
  InvoiceValsSaleOrder,
  PrepareInvoiceValsInput,
  SaleLineOrderRef,
  SaleOrderWindowAction,
} from './lib/pos-order';
export {
  actionViewSaleOrder,
  computeCurrencyRate,
  countLinkedSaleOrders,
  prepareInvoiceVals,
  resolveCrmTeamId,
  saleOrdersToConfirmOnPaid,
  selectSaleOrdersToConfirm,
} from './lib/pos-order';

export type {
  PosMoveLineData,
  PosMoveLineMeta,
  PrepareAccountMoveLineDataInput,
  PrepareAccountMoveLineDataResult,
} from './lib/pos-order-lines';
export {
  POS_ORDER_LINE_SALE_FIELDS,
  computeHasDefaultProduct,
  computeQtyDelivered,
  posOrderLineSaleLoadFields,
  prepareAccountMoveLineData,
  prepareRefundData,
} from './lib/pos-order-lines';

export type {
  DownpaymentLineGroup,
  DownpaymentLineSplit,
  DownpaymentRefundWrite,
  SyncedPosLine,
} from './lib/pos-order-sync';
export {
  collectUsedPosLineIds,
  computeRefundedDownpaymentPriceUnit,
  groupDownpaymentLines,
  planDownpaymentRefundWrites,
  splitDownpaymentLines,
} from './lib/pos-order-sync';

export type { DefaultProductPlan, DefaultProductValues } from './lib/pos-config';
export {
  DEFAULT_SOL_PRODUCT_XMLID,
  DOWN_PAYMENT_PRODUCT_XMLID,
  collectSpecialProductIds,
  planDefaultProducts,
} from './lib/pos-config';

export type {
  PosLoadDomain,
  PosLoadDomainLeaf,
  SaleOrderPosLoadData,
  SaleOrderPosLoadDataInput,
} from './lib/pos-load';
export {
  SALE_ORDER_LINE_POS_LOAD_FIELDS,
  SALE_ORDER_POS_LOAD_FIELDS,
  assembleSaleOrderPosLoadData,
  keepPosSaleOrder,
  keepPosSaleOrderLine,
  partnerPosLoadFields,
  posLineRecordIds,
  posSessionLoadModels,
  productTemplatePosLoadFields,
  saleOrderLinePosLoadDependencies,
  saleOrderLinePosLoadDomain,
  saleOrderLinePosLoadFields,
  saleOrderPosLoadDomain,
  saleOrderPosLoadFields,
} from './lib/pos-load';

export type {
  PosReportDomainLeaf,
  PosReportLine,
  PosReportOrder,
  PosReportPartner,
  PosReportProduct,
  PosReportRowInput,
} from './lib/sale-report';
export {
  caseValueOrOne,
  computePosReportRow,
  getDoneStates,
  posOrderLineDomain,
  posReportGroupByColumns,
  resolveOrderReference,
} from './lib/sale-report';

export type { ReceiptLineData } from './lib/receipt';
export { generateReceiptLineData } from './lib/receipt';

export type {
  DownPaymentDetailValues,
  DownpaymentSaleOrderLine,
  SaleDetail,
  SaleLineTaxExtraValues,
  SaleLineTaxExtraValuesInput,
} from './lib/downpayment';
export {
  buildDownPaymentDetails,
  computeDownPaymentAmount,
  computePosLineUnitPrice,
  computeSaleDetails,
  getConvertedQuantityFromSaleOrderLine,
  ignoredProductIdsForTotalDiscount,
  isSaleOrderLineNote,
  parseDownPaymentDetails,
  prepareSaleLineExtraValuesForTaxes,
  resolveOrderDisplayProductName,
} from './lib/downpayment';

export type {
  CancelledSaleLinePosLine,
  DownpaymentCheckRecord,
  DownpaymentInvoiceLine,
  DownpaymentMove,
  DownpaymentPosLine,
  DownpaymentSaleLine,
  DownpaymentSaleOrder,
  DownpaymentWorld,
} from './lib/account-move';
export {
  getDownpaymentLines,
  isDownpaymentMove,
  planReflectCancelledSaleLineNames,
  reflectCancelledSaleLineName,
} from './lib/account-move';
