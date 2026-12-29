// Public entry point: pure ports of Odoo 20 project_purchase (analytic
// distribution on purchase order lines, project purchase order count and
// action, purchase report project column and the product catalog bridges).
// Implementation lives in lib/ and is private (packages/README.md). ORM/DML,
// SQL, controllers, assets and views are not ported;
// docs/diff/project_purchase.md maps every method to ported, out of scope or
// unknown.

export type {
  AnalyticAccountRootPlan,
  ProjectLineScope,
  PurchaseLineAnalyticDistributionInput,
} from './lib/line-analytic-distribution';
export {
  buildProjectAnalyticDistribution,
  computePurchaseLineAnalyticDistribution,
  isProjectPurchaseLine,
  PURCHASE_LINE_ANALYTIC_DEPENDS,
  projectAnalyticAccountIds,
} from './lib/line-analytic-distribution';

export type {
  ProjectAccountLink,
  PurchaseOrderLinesByAccount,
  PurchaseOrdersByProject,
  PurchaseOrdersCountInput,
} from './lib/purchase-orders-count';
export {
  computePurchaseOrdersCounts,
  PURCHASE_ORDERS_COUNT_FIELD,
} from './lib/purchase-orders-count';

export type {
  ProjectPurchaseOrdersActionInput,
  ProjectPurchaseOrdersActionValues,
  PurchaseOrderLineDomain,
} from './lib/purchase-orders-action';
export {
  buildProjectPurchaseOrderLineDomain,
  buildProjectPurchaseOrdersAction,
} from './lib/purchase-orders-action';

export { getPurchaseOrderProjectDomain } from './lib/purchase-order';

export { PURCHASE_REPORT_PROJECT_FIELD, withProjectColumn } from './lib/purchase-report';

export { buildCatalogUpdateParams, computeCatalogContextUpdate } from './lib/catalog';
