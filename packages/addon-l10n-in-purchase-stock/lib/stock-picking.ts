// Pure port of the stock.picking extensions in Odoo 20 l10n_in_purchase_stock.
// Source: odoo-old/addons/l10n_in_purchase_stock/models/stock_picking.py:9-19
// on top of odoo-old/addons/l10n_in_stock/models/stock_picking.py:14-33
// (Odoo 20 @ 67611077d3ee).

/**
 * `_get_l10n_in_dropship_dest_partner` (stock_picking.py:9-13): the dropship
 * destination is the purchase order's `dest_address_id`; without a purchase
 * order it is False (null). The base method (l10n_in_stock:14-19) returns
 * nothing, so there is no base result to keep.
 */
export function l10nInDropshipDest<P>(
  purchaseOrder: { readonly destAddress: P | null } | null,
): P | null {
  return purchaseOrder ? purchaseOrder.destAddress : null;
}

/**
 * `_l10n_in_get_fiscal_position` (stock_picking.py:15-19): a picking linked to
 * a purchase order exposes that order's `fiscal_position_id`, even when it is
 * empty; otherwise the base hook (l10n_in_stock:28-33, a pass returning None)
 * decides. `baseFiscalPosition` is that `super()` result.
 */
export function l10nInFiscalPosition<F>(
  purchaseOrder: { readonly fiscalPosition: F | null } | null,
  baseFiscalPosition: F | null,
): F | null {
  if (purchaseOrder) return purchaseOrder.fiscalPosition;
  return baseFiscalPosition;
}
