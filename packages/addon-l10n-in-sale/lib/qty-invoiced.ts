// sale.order.line._affects_qty_invoiced in l10n_in_sale:
// l10n_in_sale/models/sale_order_line.py:9-15, on top of the sale hook at
// sale/models/sale_order_line.py:2396-2405.

/**
 * `_affects_qty_invoiced` (sale_order_line.py:9-15): the sale hook's decision,
 * except that a price-adjustment credit or debit note does not affect the
 * invoiced quantity. The super() decision is an input, so the base sale rules
 * stay in addon-sale.
 */
export function affectsQtyInvoiced(
  superResult: boolean,
  adjustmentType: string | null | undefined,
): boolean {
  return superResult && adjustmentType !== 'price_adjustment';
}
