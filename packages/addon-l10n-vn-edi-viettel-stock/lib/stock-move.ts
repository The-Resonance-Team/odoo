// Pure port of the stock.move EDI computes of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_move.py
//   _compute_l10n_vn_edi_unit_price  :20-24
//   _compute_l10n_vn_edi_total_price :26-30
// (Odoo 20 @ 67611077d3ee).
// The move recordset stays in the caller: each move is passed as plain values.

/**
 * _compute_l10n_vn_edi_unit_price (stock_move.py:21-24): a stored, manually
 * editable price. Odoo only fills it when it is falsy, so a manual value is
 * kept; otherwise it is the product's sales price, or 0 without a product.
 */
export function computeUnitPrice(
  currentUnitPrice: number | null | undefined,
  productListPrice: number | null | undefined,
): number {
  return currentUnitPrice || productListPrice || 0;
}

export interface TotalPriceInput {
  readonly unitPrice: number;
  /** `move.product_uom_qty` (demand). */
  readonly productUomQty: number;
  /** `move.quantity` (done or reserved quantity). */
  readonly quantity: number;
  /** `move.state`: draft, waiting, confirmed, assigned, done or cancel. */
  readonly state: string;
}

/**
 * _compute_l10n_vn_edi_total_price (stock_move.py:27-30): a draft move uses
 * its demand, every other state its quantity; both are multiplied by the EDI
 * unit price with no currency rounding.
 */
export function computeTotalPrice(input: TotalPriceInput): number {
  const quantity = input.state !== 'draft' ? input.quantity : input.productUomQty;
  return input.unitPrice * quantity;
}
