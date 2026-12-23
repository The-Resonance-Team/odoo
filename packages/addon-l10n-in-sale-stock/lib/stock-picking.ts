// Pure port of the stock.picking extensions in Odoo 20 l10n_in_sale_stock.
// Source: odoo-old/addons/l10n_in_sale_stock/models/stock_picking.py:9-19
// on top of odoo-old/addons/l10n_in_stock/models/stock_picking.py:21-33
// (Odoo 20 @ 67611077d3ee).

/**
 * `_l10n_in_get_invoice_partner` (stock_picking.py:9-13): a picking linked to
 * a sale order exposes that order's `partner_invoice_id`; without one it is
 * False (null). The base hook (l10n_in_stock:21-26) is a `pass` returning
 * None, so there is no base result to keep.
 */
export function l10nInInvoicePartner<P>(
  saleOrder: { readonly partnerInvoice: P | null } | null,
): P | null {
  return saleOrder ? saleOrder.partnerInvoice : null;
}

/**
 * `_l10n_in_get_fiscal_position` (stock_picking.py:15-19): a picking linked
 * to a sale order exposes that order's `fiscal_position_id`, even when it is
 * empty; otherwise the base hook (l10n_in_stock:28-33, a pass returning None)
 * decides. `baseFiscalPosition` is that `super()` result.
 */
export function l10nInFiscalPosition<F>(
  saleOrder: { readonly fiscalPosition: F | null } | null,
  baseFiscalPosition: F | null,
): F | null {
  if (saleOrder) return saleOrder.fiscalPosition;
  return baseFiscalPosition;
}
