// Pure port of Odoo 20 account.move.line COGS bridge in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/account_move_line.py:9-17
// (_compute_cogs_move_ids).

export interface SubcontractCogsPurchaseMove {
  readonly id: bigint;
  /** stock.move.product_id. */
  readonly productId: bigint;
  /** m._get_subcontract_production(): productions of is_subcontract origin moves. */
  readonly productions: readonly {
    readonly finishedMoves: readonly {
      readonly id: bigint;
      readonly productId: bigint;
    }[];
  }[];
}

/**
 * _compute_cogs_move_ids (account_move_line.py:9-17): for each valued purchase
 * move of a bill line, add the finished moves of its subcontracting production
 * whose product matches the purchase move's product.
 */
export function computeSubcontractCogsMoveIds(input: {
  readonly currentCogsMoveIds: readonly bigint[];
  readonly purchaseLineMoves: readonly SubcontractCogsPurchaseMove[];
}): bigint[] {
  const finishedMoveIds = new Set(input.currentCogsMoveIds);
  for (const move of input.purchaseLineMoves) {
    for (const production of move.productions) {
      for (const finishedMove of production.finishedMoves) {
        if (finishedMove.productId === move.productId) {
          finishedMoveIds.add(finishedMove.id);
        }
      }
    }
  }
  return [...finishedMoveIds];
}
