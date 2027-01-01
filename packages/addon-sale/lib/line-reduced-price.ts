/** Supplied discount/tax-resolved subtotal and ordered quantity in its canonical unit. */
export interface SaleLineReducedTaxExclInput {
  readonly productUomQty: number;
  readonly priceSubtotal: number;
}

/** Supplied discount/tax-resolved total and ordered quantity in its canonical unit. */
export interface SaleLineReducedTaxInclInput {
  readonly productUomQty: number;
  readonly priceTotal: number;
}

/** Odoo sale_order_line.py:1091-1096; raw arithmetic before Monetary storage. */
export function computeSaleLineReducedTaxExcl(input: SaleLineReducedTaxExclInput): number {
  if (input.productUomQty === 0) return 0;
  return input.priceSubtotal / input.productUomQty;
}

/** Odoo sale_order_line.py:1098-1103; raw arithmetic before Monetary storage. */
export function computeSaleLineReducedTaxIncl(input: SaleLineReducedTaxInclInput): number {
  if (input.productUomQty === 0) return 0;
  return input.priceTotal / input.productUomQty;
}
