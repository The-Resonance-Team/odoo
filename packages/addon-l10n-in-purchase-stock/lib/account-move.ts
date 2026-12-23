// Pure port of the account.move extension in Odoo 20 l10n_in_purchase_stock.
// Source: odoo-old/addons/l10n_in_purchase_stock/models/account_move.py:10-17
// on top of odoo-old/addons/l10n_in/models/account_invoice.py:459-463
// (Odoo 20 @ 67611077d3ee).

/**
 * One invoice line reduced to what the warehouse-address mapping reads.
 * `P` is a partner reference; `id` is its canonical identity, used like a
 * recordset's distinct records.
 */
export interface PurchaseInvoiceLine<P extends { readonly id: bigint }> {
  /** `purchase_line_id` (many2one, so at most one); null when not from a purchase order. */
  readonly purchaseLine: {
    /** `move_ids.warehouse_id.partner_id`, one entry per move. */
    readonly moveWarehousePartners: readonly P[];
  } | null;
}

/**
 * `_l10n_in_get_warehouse_address` (account_move.py:10-17): keep the base
 * address unless the invoice lines come from purchase orders that all point at
 * exactly one warehouse partner. The mapping is
 * `invoice_line_ids.purchase_line_id.move_ids.warehouse_id.partner_id`; the
 * mapped recordset is deduplicated by id, and `len(...) == 1` returns that
 * single partner. Lines without a purchase line contribute nothing, so an
 * empty mapping falls back to the base address (:12-17). The base
 * implementation (account_invoice.py:459-463) returns False and is the
 * caller's `baseAddress`.
 */
export function l10nInWarehouseAddress<P extends { readonly id: bigint }>(
  invoiceLines: readonly PurchaseInvoiceLine<P>[],
  baseAddress: P | null,
): P | null {
  const partners: P[] = [];
  const seen = new Set<bigint>();
  for (const line of invoiceLines) {
    if (!line.purchaseLine) continue;
    for (const partner of line.purchaseLine.moveWarehousePartners) {
      if (seen.has(partner.id)) continue;
      seen.add(partner.id);
      partners.push(partner);
    }
  }
  return partners.length === 1 ? partners[0] : baseAddress;
}
