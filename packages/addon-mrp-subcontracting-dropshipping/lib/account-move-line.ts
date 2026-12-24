// Pure ports of Odoo 20 mrp_subcontracting_dropshipping account.move.line extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/account_move_line.py

export interface DropshippedMoveFact {
  readonly isResupplyDropship: boolean;
  readonly isResupplyDropshipOfDropshippedProduction: boolean;
}

export interface UseInventoryValuationInput {
  readonly superUseInventoryValuation: boolean;
  readonly isStorable: boolean;
  readonly dropshippedMoves: readonly DropshippedMoveFact[];
}

export function useInventoryValuation(input: UseInventoryValuationInput): boolean {
  const moves = input.dropshippedMoves;
  const eligible =
    input.isStorable &&
    moves.length > 0 &&
    moves.every(
      (move) => move.isResupplyDropship && !move.isResupplyDropshipOfDropshippedProduction,
    );
  return input.superUseInventoryValuation || eligible;
}
