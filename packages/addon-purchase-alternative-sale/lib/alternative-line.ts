// purchase.alternative.create._get_alternative_line_value
// (odoo-old/addons/purchase_alternative_sale/wizard/purchase_alternative_create.py).
// The bridge keeps the sale-line link when an alternative RFQ is created from a
// PO that was generated for a sale order (MTO/subcontract service).

export interface AlternativeLineSaleSource {
  /** order_line.sale_line_id.id; null when the PO line has no sale line link. */
  readonly saleLineId: bigint | null;
}

/**
 * Extends a base alternative-PO line value with the source sale line id.
 * Odoo sets sale_line_id only when the source line has one (truthy recordset).
 */
export function applySaleLineToAlternativeLineValue<T extends object>(
  baseValue: T,
  source: AlternativeLineSaleSource,
): T & { saleLineId?: bigint } {
  if (source.saleLineId === null) {
    return { ...baseValue };
  }
  return { ...baseValue, saleLineId: source.saleLineId };
}
