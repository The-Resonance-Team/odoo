// Pure port of the stock.picking extensions in Odoo 20 l10n_in_stock.
// Source: odoo-old/addons/l10n_in_stock/models/stock_picking.py:10-33
// (Odoo 20 @ 67611077d3ee).

/**
 * `_should_generate_commercial_invoice` (stock_picking.py:10-12): the override
 * calls `super()` for its side effects and then always returns True, whatever
 * the other overrides decided (`stock_delivery/models/stock_picking.py:257`).
 * The pure decision is therefore constant; the discarded super result is not
 * an input.
 */
export function shouldGenerateCommercialInvoice(): boolean {
  return true;
}

/**
 * `_get_l10n_in_dropship_dest_partner` (stock_picking.py:14-19): the base hook
 * is a `pass` returning None; `l10n_in_purchase_stock` overrides it.
 */
export function l10nInDropshipDestPartner(): null {
  return null;
}

/**
 * `_l10n_in_get_invoice_partner` (stock_picking.py:21-26): the base hook is a
 * `pass` returning None; `l10n_in_sale_stock` overrides it.
 */
export function l10nInInvoicePartner(): null {
  return null;
}

/**
 * `_l10n_in_get_fiscal_position` (stock_picking.py:28-33): the base hook is a
 * `pass` returning None; the purchase and sale stock overrides replace it.
 */
export function l10nInFiscalPosition(): null {
  return null;
}
