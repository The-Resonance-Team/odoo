// Public entry point: pure ports of Odoo 20 purchase_repair behavior (the
// bridge between purchase orders and repair orders: source repair links on
// purchases and generated purchase links on repairs). Implementation lives in
// lib/ and is private (packages/README.md). Views, data, controllers and
// ORM/DML are not ported; docs/diff/purchase-repair.md maps every method.

export type { ActionPlanRecord } from './lib/action';

export type { PurchaseRepairSources } from './lib/purchase-order';
export {
  buildRepairOrdersAction,
  collectRepairOrderIds,
  computeRepairCount,
} from './lib/purchase-order';

export type { RepairPurchaseSources } from './lib/repair-order';
export {
  buildPurchaseOrdersAction,
  collectPurchaseOrderIds,
  computePurchaseCount,
} from './lib/repair-order';
