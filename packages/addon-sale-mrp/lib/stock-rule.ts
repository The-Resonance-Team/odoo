// Pure port of the sale_mrp extension of stock.rule._prepare_mo_vals.
// Source: odoo-old/addons/sale_mrp/models/stock_rule.py:4-10.
// The MO values and the write stay in the caller.

/**
 * _prepare_mo_vals: the sale line of the procurement values is copied on the
 * manufacturing order values only when there is one (Odoo tests truthiness,
 * so an empty relation is left out rather than written as False).
 */
export function prepareMoVals<T extends Record<string, unknown>>(
  base: T,
  valuesSaleLineId: bigint | null,
): T & { sale_line_id?: bigint } {
  if (valuesSaleLineId === null) return base;
  return { ...base, sale_line_id: valuesSaleLineId };
}
