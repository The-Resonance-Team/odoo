// Pure port of Odoo 20 purchase_stock account.move.line COGS extension.
// Source: odoo-old/addons/purchase_stock/models/account_move_line.py:11-15
// (_compute_cogs_move_ids).

/**
 * _compute_cogs_move_ids (account_move_line.py:11-15): a bill line linked to a
 * purchase line takes the valued moves of that line as its COGS moves;
 * otherwise the stock_account value is kept.
 */
export function computeCogsMoveIds(input: {
  readonly purchaseLineId: bigint | null;
  readonly moves: readonly { readonly id: bigint; readonly isValued: boolean }[];
  readonly currentCogsMoveIds: readonly bigint[];
}): bigint[] {
  if (input.purchaseLineId === null) return [...input.currentCogsMoveIds];
  return input.moves.filter((move) => move.isValued).map((move) => move.id);
}
