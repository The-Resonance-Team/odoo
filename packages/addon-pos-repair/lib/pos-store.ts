// Pure port of the pos_repair POS store patch
// (odoo-old/addons/pos_repair/static/src/overrides/pos_store.js, pinned 67611077d3ee).
// The OWL store/service wiring is out of scope.

/**
 * `getConvertedQuantityFromSaleOrderline` (:8-15): a repair sale order line
 * uses its full product UoM quantity (e.g. a discount/quotation repair line)
 * instead of the super conversion, which subtracts already invoiced quantity.
 *
 * For a non-repair line this returns `productUomQty - qtyInvoiced`, the same
 * formula as pos_sale's `getConvertedQuantityFromSaleOrderLine`.
 */
export function computeConvertedQuantityFromSaleOrderLine(input: {
  readonly isRepairLine: boolean;
  readonly productUomQty: number;
  readonly qtyInvoiced: number;
}): number {
  if (input.isRepairLine) {
    return input.productUomQty;
  }
  return input.productUomQty - input.qtyInvoiced;
}
