// Pure ports of the sale links on mrp.production.
// Source: odoo-old/addons/sale_mrp/models/mrp_production.py:10-62.
// Recordsets and writes stay in the caller.

/**
 * _compute_sale_order_count: the number of distinct sale orders behind the
 * production's stock references and its origin sale line.
 */
export function computeSaleOrderCount(input: {
  readonly referenceSaleIds: readonly bigint[];
  readonly saleLineOrderId: bigint | null;
}): number {
  const saleOrderIds = new Set<bigint>(input.referenceSaleIds);
  if (input.saleLineOrderId !== null) saleOrderIds.add(input.saleLineOrderId);
  return saleOrderIds.size;
}

/** A finished move, by product. */
export interface FinishedMoveRef {
  readonly id: bigint;
  readonly productId: bigint;
}

/**
 * action_confirm: a sale line with a product hands itself to the finished
 * moves of that same product. A section line has no product, so nothing is
 * copied (Odoo case: test_mo_confirm_does_not_copy_section_sale_line).
 */
export function selectFinishedMoveIdsForSaleLine(input: {
  readonly saleLineProductId: bigint | null;
  readonly productionProductId: bigint;
  readonly finishedMoves: readonly FinishedMoveRef[];
}): bigint[] {
  if (input.saleLineProductId === null) return [];
  return input.finishedMoves
    .filter((move) => move.productId === input.productionProductId)
    .map((move) => move.id);
}

/**
 * _get_backorder_mo_vals: the backorder keeps the origin sale line, empty when
 * there is none (Odoo's False).
 */
export function prepareBackorderMoVals(
  base: Readonly<Record<string, unknown>>,
  saleLineId: bigint | null,
): Record<string, unknown> {
  return { ...base, sale_line_id: saleLineId === null ? false : saleLineId };
}
