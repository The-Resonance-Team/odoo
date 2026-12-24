// Public entry point: pure ports of Odoo 20 sale_project_stock
// (analytic line billable types, project picking action warehouse defaults,
// stock move reinvoice prices/values and picking validation reinvoicing).
// Implementation lives in lib/ and is private (packages/README.md).
// Models, ORM/DML, views, translations, data and i18n stay with the caller.
// docs/diff/sale_project_stock.md maps every method to ported, unknown or
// out of scope.

export type { BillableTypeEntry } from './lib/analytic-line';
export {
  appendPickingBillableTypes,
  BASE_REVENUE_BILLABLE_TYPES,
  computeCategoryReport,
  PICKING_ANALYTIC_CATEGORY,
  PICKING_BILLABLE_TYPES,
  PICKING_COST_BILLABLE_TYPE,
  PICKING_REVENUE_BILLABLE_TYPE,
  selectBillableCost,
  selectInvoiceType,
} from './lib/analytic-line';

export type { WarehousePickingTypes } from './lib/project-project';
export { applyWarehouseToPickingAction, selectWarehousePickingTypeId } from './lib/project-project';

export type {
  ReinvoiceSaleLineInput,
  ReinvoiceSaleLineValues,
  SaleInvoicePriceInput,
} from './lib/stock-move';
export {
  applyProjectToAssignPickingValues,
  applyProjectToNewPickingValues,
  applyProjectToProcurementValues,
  isReinvoicablePolicy,
  prepareSaleLineValues,
  REINVOICABLE_POLICIES,
  selectSaleInvoicePrice,
} from './lib/stock-move';

export type {
  ReinvoiceOrder,
  ReinvoiceOrderBlocker,
  ReinvoicingLinesInput,
  ReinvoicingMoveInput,
  ReinvoicingPickingContext,
} from './lib/stock-picking';
export {
  findReinvoiceOrderBlocker,
  prepareReinvoicingSaleLines,
  reinvoiceOrderErrorMessage,
  resolveLastSaleLineSequence,
  selectReinvoicableMoves,
  shouldReinvoicePicking,
} from './lib/stock-picking';
