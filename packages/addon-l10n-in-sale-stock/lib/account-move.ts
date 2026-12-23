// Pure port of the account.move extension in Odoo 20 l10n_in_sale_stock.
// Source: odoo-old/addons/l10n_in_sale_stock/models/account_move.py:10-16
// on top of odoo-old/addons/l10n_in/models/account_invoice.py:459-463
// (Odoo 20 @ 67611077d3ee).

/**
 * One invoice line reduced to what the warehouse-address mapping reads.
 * `P` is a partner reference; `id` is its canonical identity, used like a
 * recordset's distinct records.
 */
export interface SaleInvoiceLine<P extends { readonly id: bigint }> {
  /** `sale_line_ids` (many2many, so any number of sale lines per invoice line). */
  readonly saleLines: readonly {
    /** `order_id.warehouse_id.partner_id`; null when the order has no warehouse partner. */
    readonly warehousePartner: P | null;
  }[];
}

/**
 * `_l10n_in_get_warehouse_address` (account_move.py:10-16): keep the base
 * address unless the invoice lines come from sale orders that all point at
 * exactly one warehouse partner. The mapping is
 * `invoice_line_ids.sale_line_ids.order_id.warehouse_id.partner_id`; the
 * mapped recordset is deduplicated by id, and `len(...) == 1` returns that
 * single partner (:12-15). Lines without a sale line contribute nothing, so an
 * empty mapping falls back to the base address (:16). The base implementation
 * (account_invoice.py:459-463) returns False and is the caller's
 * `baseAddress`.
 */
export function l10nInWarehouseAddress<P extends { readonly id: bigint }>(
  invoiceLines: readonly SaleInvoiceLine<P>[],
  baseAddress: P | null,
): P | null {
  const partners: P[] = [];
  const seen = new Set<bigint>();
  for (const line of invoiceLines) {
    for (const saleLine of line.saleLines) {
      const partner = saleLine.warehousePartner;
      if (partner === null || seen.has(partner.id)) continue;
      seen.add(partner.id);
      partners.push(partner);
    }
  }
  return partners.length === 1 ? partners[0] : baseAddress;
}
