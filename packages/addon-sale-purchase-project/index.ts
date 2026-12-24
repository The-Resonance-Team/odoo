// Public entry point: pure ports of Odoo 20 sale_purchase_project
// (the technical bridge between sale orders, purchase orders and project
// analytic lines). Implementation lives in lib/ and is private
// (packages/README.md). Models, ORM wiring and translations stay with the
// caller; docs/diff/sale_purchase_project.md maps every method.

export type {
  AnalyticLineBillableCost,
  BillableType,
  ProjectBillableTypeLine,
} from './lib/analytic-line';
export {
  PURCHASE_ORDER_BILLABLE_TYPE,
  REVENUE_BILLABLE_TYPES,
  appendPurchaseOrderBillableType,
  computeCategoryReport,
  computeProjectBillableType,
  matchesPurchaseOrderBillableLine,
  resolveBillableCost,
  selectionBillableType,
} from './lib/analytic-line';

export type {
  AnalyticDistribution,
  PurchaseLineAnalyticDistributionInput,
  PurchaseOrderProjectInput,
} from './lib/sale-order-line';
export {
  applyProjectAnalyticDistribution,
  applyProjectToPurchaseOrderValues,
} from './lib/sale-order-line';
