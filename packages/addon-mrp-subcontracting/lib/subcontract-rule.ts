// Pure port of Odoo 20 mrp_subcontracting stock.rule helpers.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_rule.py (pinned
// 67611077d3ee).

/**
 * _push_prepare_move_copy_values (stock_rule.py:9-12): a pushed copy of a move
 * is never a subcontract receipt.
 */
export function pushPrepareMoveCopyValues<T extends { readonly isSubcontract?: boolean }>(
  values: T,
): T & { readonly isSubcontract: false } {
  return { ...values, isSubcontract: false };
}

export interface StockMovePartnerInput {
  /** move values' partner_id, or null. */
  readonly partnerId: bigint | null;
  /** move_dest_ids.raw_material_production_id.subcontractor_id, or null. */
  readonly moveDestRawMaterialSubcontractorId: bigint | null;
}

/**
 * _get_stock_move_values (stock_rule.py:14-19): without a partner, a move
 * destined to a subcontracted MO is assigned the subcontractor.
 */
export function getStockMovePartnerId(input: StockMovePartnerInput): bigint | null {
  if (input.partnerId !== null) return input.partnerId;
  return input.moveDestRawMaterialSubcontractorId;
}

/**
 * _get_moves_to_assign_domain (stock_rule.py:21-23): the assignment search
 * excludes subcontract receipts.
 */
export function filterMovesToAssign<T extends { readonly isSubcontract: boolean }>(
  moves: readonly T[],
): T[] {
  return moves.filter((move) => !move.isSubcontract);
}
