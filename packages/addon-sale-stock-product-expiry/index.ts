// Public entry point: pure ports of Odoo 20 sale_stock_product_expiry.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Ported: the sale.order.line _read_qties override (fresh-qty forecast context
// and per-product free_qty replacement for expiration-tracked products) and the
// account.move _extract_extra_invoiced_lot_values enrichment. Record reads,
// ORM contexts and field wiring stay in the caller.
// Unknown / out of scope: UI assets/tours, the ORM super() calls, and the
// product_expiry quantity-gather semantics behind fresh_qty_forecast (ported in
// @odoo/addon-product-expiry). docs/diff/sale_stock_product_expiry.md maps
// every method to ported, unknown or out of scope.

export type { ProductQty } from './lib/sale-order-line';
export {
  FRESH_QTY_FORECAST_CONTEXT,
  computeFreshQtyForecastContext,
  computeReadQtiesWithExpiry,
  hasExpirationTrackedProduct,
} from './lib/sale-order-line';

export { extractExtraInvoicedLotValues } from './lib/account-move';
