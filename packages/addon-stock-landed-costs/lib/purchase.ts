// Pure port of the stock_landed_costs extension of purchase.order.line.
// Source: odoo-old/addons/stock_landed_costs/models/purchase.py (pinned
// 67611077d3ee): _prepare_account_move_line at lines 7-10.

/**
 * `PurchaseOrderLine._prepare_account_move_line` (:7-10): the bill line
 * inherits the product's landed cost flag.
 */
export function computePurchaseLineInvoiceVals<T extends object>(
  baseVals: T,
  productLandedCostOk: boolean,
): T & { readonly is_landed_costs_line: boolean } {
  return { ...baseVals, is_landed_costs_line: productLandedCostOk };
}
