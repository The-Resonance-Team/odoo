// Public entry point: pure ports of Odoo 20 sale_purchase_stock behavior, the
// bridge between sale.order / sale.order.line, purchase.order / purchase.order.line
// and stock.move. It adds the stock-reference purchase/sale order unions, the
// sale line on prepared purchase stock moves, the sale-line candidate filter,
// the procurement line values, the vendor-language variant description, the
// dropshipping move description language and the vendor notification plan.
// Implementation lives in lib/ and is private (packages/README.md). Views,
// data, controllers, wizards and ORM/DML are not ported;
// docs/diff/sale_purchase_stock.md maps every method.

export { mergePurchaseOrders, computePurchaseOrderCount } from './lib/sale-order';

export { mergeSaleOrders, computeSaleOrderCount } from './lib/purchase-order';

export type {
  SalePreparedStockMove,
  SaleLineMoveFacts,
  SaleLineMoveValues,
} from './lib/purchase-order-line';
export { applySaleLineToStockMoveValues } from './lib/purchase-order-line';

export type {
  ProcurementValues,
  SaleLineCandidate,
  PurchaseLineValues,
  VendorLangInput,
} from './lib/procurement';
export {
  filterCandidateLinesBySaleLine,
  applyProcurementValuesToPurchaseLine,
  vendorLangProcurementValues,
} from './lib/procurement';

export type { MoveDescriptionInput, MoveDescriptionPlan } from './lib/stock-move';
export { planMoveDescription } from './lib/stock-move';

export type { VendorNotificationPlan, VendorNotificationInput } from './lib/stock-rule';
export { planVendorNotification } from './lib/stock-rule';

export type { ReturnActionInput } from './lib/views';
export { computeDestAddressReadonly, computeReturnActionVisible } from './lib/views';
