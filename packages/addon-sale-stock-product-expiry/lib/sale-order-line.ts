// Pure port of the Odoo 20 sale_stock_product_expiry extension of
// sale.order.line._read_qties. Source:
// odoo-old/addons/sale_stock_product_expiry/models/sale_order_line.py
// (pinned 67611077d3ee). Record reads and ORM contexts stay in the caller.

/**
 * The product quantity fields read by sale_stock._read_qties
 * (sale_order_line.py:61-71).
 */
export interface ProductQty {
  readonly qty_available: number;
  readonly free_qty: number;
  readonly virtual_available: number;
}

/** Context key product_expiry reads to exclude expired-removal stock. */
export const FRESH_QTY_FORECAST_CONTEXT = 'fresh_qty_forecast';

/**
 * The override always calls super with `fresh_qty_forecast=True` so
 * product_expiry computes fresh (non-expired-removal) quantities.
 */
export function computeFreshQtyForecastContext(): {
  readonly [FRESH_QTY_FORECAST_CONTEXT]: true;
} {
  return { [FRESH_QTY_FORECAST_CONTEXT]: true };
}

/**
 * _read_qties guard (sale_stock_product_expiry/sale_order_line.py:11-16):
 * free_qty is overridden only when any line uses an expiration-tracked product.
 */
export function hasExpirationTrackedProduct(useExpirationDates: readonly boolean[]): boolean {
  return useExpirationDates.some(Boolean);
}

/**
 * _read_qties (sale_stock_product_expiry/sale_order_line.py:9-16): super is
 * called with fresh_qty_forecast=True (the caller). When any product uses
 * expiration dates, replace each record's free_qty with the fresh free_qty
 * read for that product in the warehouse (no to_date). Other quantity fields
 * keep the super result. Records and overrides are paired positionally, like
 * Odoo's zip(res, mapped('product_id').read(['free_qty'])).
 */
export function computeReadQtiesWithExpiry<T extends ProductQty>(
  records: readonly T[],
  freshFreeQtyByProduct: readonly (number | null | undefined)[],
  useExpirationDates: readonly boolean[],
): T[] {
  const out = records.map((record) => ({ ...record }));
  if (!hasExpirationTrackedProduct(useExpirationDates)) return out;
  for (let i = 0; i < out.length; i++) {
    const freeQty = freshFreeQtyByProduct[i];
    if (freeQty !== null && freeQty !== undefined) {
      out[i] = { ...out[i], free_qty: freeQty };
    }
  }
  return out;
}
