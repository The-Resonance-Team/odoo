// Public entry point: pure ports of Odoo 20 purchase_requisition behavior
// (agreement states, dates, line types and sections, ordered quantities, line
// price units, purchase order and line bridges). Implementation lives in lib/
// and is private (packages/README.md). Models, tables, views, reports,
// security, mail and ORM/DML are not ported; docs/diff/purchase_requisition.md
// maps every method.

export type {
  RequisitionAction,
  RequisitionLineDisplayType,
  RequisitionState,
  RequisitionType,
} from './lib/selections';
export {
  computeRequisitionState,
  DEFAULT_REQUISITION_LINE_SEQUENCE,
  DEFAULT_REQUISITION_STATE,
  DEFAULT_REQUISITION_TYPE,
  REQUISITION_ACTION_STATES,
  REQUISITION_LINE_DISPLAY_TYPES,
  REQUISITION_STATES,
  REQUISITION_TYPES,
} from './lib/selections';

export type {
  BlanketOrderConfirmationIssue,
  PurchaseOrderState,
  RequisitionConfirmLine,
  RequisitionCurrencyInput,
  RequisitionDates,
  RequisitionRenameInput,
  RequisitionRenamePlan,
} from './lib/requisition';
export {
  BLANKET_ORDER_MISSING_PRICE_ERROR,
  BLANKET_ORDER_MISSING_QUANTITY_ERROR,
  BLANKET_ORDER_SEQUENCE_CODE,
  computeRequisitionCurrencyId,
  computeRequisitionOrderCount,
  filterCancellablePurchaseOrders,
  findBlockingPurchaseOrders,
  isRequisitionDeletable,
  OPEN_PURCHASE_ORDER_STATES,
  planRequisitionRename,
  PURCHASE_TEMPLATE_SEQUENCE_CODE,
  REQUISITION_CLOSE_ERROR,
  REQUISITION_DATE_ERROR,
  REQUISITION_DELETE_ERROR,
  REQUISITION_NOT_DRAFT_RENAME_ERROR,
  selectRequisitionSequenceCode,
  validateBlanketOrderConfirmation,
  validateRequisitionDates,
} from './lib/requisition';

export type {
  RequisitionDisplayLineValues,
  RequisitionDisplayOrderLineInput,
  RequisitionDisplayOrderLineValues,
  RequisitionLineTypeError,
  RequisitionOrderLineInput,
  RequisitionOrderLineValues,
  RequisitionParentLine,
  RequisitionProductOrderLineInput,
  RequisitionProductOrderLineValues,
  RequisitionSectionChild,
  RequisitionSectionRef,
} from './lib/requisition-line';
export {
  BLANKET_ORDER_NON_POSITIVE_PRICE_ERROR,
  canChangeRequisitionLineType,
  computeRequisitionLineParentIds,
  computeRequisitionLinePriceSubtotal,
  computeRequisitionSectionTotals,
  getRequisitionDisplayLineValues,
  getRequisitionLineTypeErrorMessage,
  getRequisitionSectionLines,
  isBlanketOrderLinePriceValid,
  isRequisitionLineInSection,
  LINE_TYPE_CHANGE_ERROR,
  PRODUCT_REQUIRED_ON_LINE_ERROR,
  prepareRequisitionPurchaseOrderLine,
  SECTION_LINE_WITH_PRODUCT_ERROR,
  shouldCreateSupplierInfo,
  shouldUnlinkRequisitionSupplierInfo,
  validateRequisitionLineType,
} from './lib/requisition-line';

export type {
  RequisitionOrderedLine,
  RequisitionOrderedPurchaseLine,
  RequisitionOrderedPurchaseOrder,
  RequisitionOrderedQty,
  RequisitionOrderedQtyInput,
} from './lib/ordered-qty';
export { computeRequisitionOrderedQuantities } from './lib/ordered-qty';

export type { RequisitionLinePriceUnitInput, RequisitionSellerInfo } from './lib/line-price-unit';
export { computeRequisitionLinePriceUnit } from './lib/line-price-unit';

export type { RequisitionLineMatch, SelectRequisitionLineInput } from './lib/purchase-order-line';
export {
  computeRequisitionPurchaseLineName,
  computeRequisitionPurchaseLinePriceUnit,
  selectRequisitionLineForPurchaseLine,
} from './lib/purchase-order-line';

export type {
  RequisitionPurchaseOrderLineSource,
  RequisitionPurchaseOrderLinesInput,
} from './lib/purchase-order';
export {
  appendRequisitionGroupedMatchField,
  appendRequisitionOrigin,
  computeRequisitionProductName,
  computeRequisitionPurchaseDateOrder,
  computeRequisitionPurchaseLineProductQty,
  planRequisitionPurchaseOrderLines,
  shouldCreateRequisitionPurchaseOrderLines,
} from './lib/purchase-order';

export type { RequisitionSeller } from './lib/product';
export { filterSellersForRequisition } from './lib/product';
