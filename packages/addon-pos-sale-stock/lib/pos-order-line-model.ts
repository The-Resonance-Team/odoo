// Pure port of the Odoo 20 pos_sale_stock extension of the pos.order.line
// frontend model. Source:
// odoo-old/addons/pos_sale_stock/static/src/app/models/pos_order_line.js
// (pinned 67611077d3ee). The patch and the model lifecycle stay in the caller.

// ---------------------------------------------------------------------------
// setup (pos_order_line.js:4-14)
// ---------------------------------------------------------------------------

/**
 * setup (pos_order_line.js:11-13): a line initialized from server data may
 * already carry a shipping date, so the linked sale order's shipping date only
 * overrides when it is set.
 */
export function resolveOrderShippingDate(
  currentShippingDate: Date | null,
  originShippingDate: Date | null | undefined,
): Date | null {
  return originShippingDate ?? currentShippingDate;
}
