// Public entry point: pure ports of Odoo 20 project_purchase_stock.
// Implementation lives in lib/ and is private (packages/README.md).
// The four Odoo methods are decision layers over super() results; recordsets,
// with_context, ORM search/create and the subcontracting chain stay with the
// caller. docs/diff/project_purchase_stock.md maps every method and gap.

export type {
  StockMoveProjectContextDelta,
  StockMoveProjectContextInput,
} from './lib/purchase-order-line';
export { resolveStockMoveProjectContext } from './lib/purchase-order-line';

export type { NewPickingProjectInput, NewPickingValuesInput } from './lib/stock-move';
export { buildNewPickingValues, resolveNewPickingProjectId } from './lib/stock-move';

export type { PurchaseOrderDomainInput, PurchaseOrderProjectInput } from './lib/stock-rule';
export {
  addProjectToPurchaseOrderDomain,
  preparePurchaseOrderProjectValues,
} from './lib/stock-rule';
