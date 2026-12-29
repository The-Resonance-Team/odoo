// Public entry point: pure ports of Odoo 20 purchase_requisition_stock
// behavior (requisition picking type default, requisition line move linking,
// purchase order onchange, stock rule PO preparation/domain and upstream
// requisition documents). Implementation lives in lib/ and is private
// (packages/README.md). Views, data, security, ORM/DML and procurement wiring
// are not ported; docs/diff/purchase_requisition_stock.md maps every method.

export type { PickingTypeCandidate } from './lib/purchase-requisition';
export {
  needsWarehouseRedirectWarning,
  prepareRequisitionLineMoveDestIds,
  selectDefaultPickingTypeId,
} from './lib/purchase-requisition';

export { applyRequisitionOnchange } from './lib/purchase-order';

export type {
  DomainTuple,
  PurchaseOrderRequisitionPatch,
  RequisitionLineRef,
  RequisitionRef,
  SupplierRequisitionInfo,
  UpstreamRequisitionDocument,
} from './lib/stock';
export {
  addRequisitionToPoDomain,
  EXCLUDED_REQUISITION_STATES,
  getSupplierRequisitionId,
  preparePurchaseOrderRequisitionValues,
  selectUpstreamRequisitionDocuments,
} from './lib/stock';
