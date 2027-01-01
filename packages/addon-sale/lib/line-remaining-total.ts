/** Caller-normalized binary numbers; quantity units, posted selection and access stay outside. */
export type SaleLineAmountToInvoiceInput = {
  readonly productUomQty: number;
  readonly qtyInvoicedPosted: number;
  readonly priceTotal: number;
};

/** Raw sale_order_line.py:1585-1596 result, before Monetary field coercion or storage. */
export function computeSaleLineAmountToInvoice(input: SaleLineAmountToInvoiceInput): number {
  if (input.productUomQty === 0) return 0;
  const qtyToInvoice = input.productUomQty - input.qtyInvoicedPosted;
  const unitPriceTotal = input.priceTotal / input.productUomQty;
  return unitPriceTotal * qtyToInvoice;
}
