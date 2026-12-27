// Pure port of the Odoo 20 sale_stock_product_expiry extension of
// account.move._extract_extra_invoiced_lot_values. Source:
// odoo-old/addons/sale_stock_product_expiry/models/account_move.py
// (pinned 67611077d3ee). The ORM lot record and super() result stay in the
// caller.

/**
 * _extract_extra_invoiced_lot_values (account_move.py:9-13): adds the lot
 * expiration date to the super() invoiced-lot values.
 */
export function extractExtraInvoicedLotValues<T extends Record<string, unknown>>(
  baseValues: T,
  lotExpirationDate: unknown,
): T & { readonly lot_expiration_date: unknown } {
  return { ...baseValues, lot_expiration_date: lotExpirationDate };
}
