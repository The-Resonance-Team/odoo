// Pure ports of Odoo 20 stock.quant quantity computes.
// Sources: odoo-old/addons/stock/models/stock_quant.py
//   _compute_available_quantity            :120-125
//   _compute_inventory_quantity_set        :225-229
//   _compute_inventory_quantity_auto_apply  :243-248
//
// The functions take plain values: no recordset, ORM, database or access.

export interface QuantAvailableQuantityInput {
  /** stock.quant.quantity, in the product UoM. */
  readonly quantity: number;
  /** stock.quant.reserved_quantity, in the product UoM. */
  readonly reservedQuantity: number;
}

/**
 * _compute_available_quantity (stock_quant.py:120-125): on-hand minus
 * reserved. The result is deliberately not clamped: an over-reserved quant is
 * negative, as in Odoo.
 */
export function computeAvailableQuantity(input: QuantAvailableQuantityInput): number {
  return input.quantity - input.reservedQuantity;
}

/**
 * _compute_inventory_quantity_set (stock_quant.py:225-229): the compute always
 * sets the flag to true; it is not a decision made from the counted quantity.
 * A later explicit write can set it back to false (that inverse is out of
 * scope).
 */
export function computeInventoryQuantitySet(): true {
  return true;
}

/**
 * _compute_inventory_quantity_auto_apply (stock_quant.py:243-248): the
 * auto-apply quantity starts as the quant's on-hand quantity. The inverse that
 * creates the adjustment move (_set_inventory_quantity) is out of scope.
 */
export function computeInventoryQuantityAutoApply(quantity: number): number {
  return quantity;
}
