/** Caller-normalized binary numbers; date resolution, unit alignment and access stay outside. */
export type SaleLineAmountAtDateInput = {
  readonly qtyDeliveredAtDate: number;
  readonly qtyInvoicedAtDate: number;
  readonly priceUnit: number;
};

/** Raw Float Amount compute from sale_order_line.py:1598-1604; no context or storage. */
export function computeSaleLineAmountAtDate(input: SaleLineAmountAtDateInput): number {
  return (input.qtyDeliveredAtDate - input.qtyInvoicedAtDate) * input.priceUnit;
}
