// Pure port of the Odoo 20 mrp.stock_move._compute_kit_quantities helper used by
// sale_mrp to turn component moves into delivered or received kit quantities.
// Source: odoo-old/addons/mrp/models/stock_move.py:601-655.
// addon-mrp does not port it yet; it is supporting behavior for
// _prepare_qty_delivered and _get_qty_procurement in this package.
//
// Seams: the caller resolves the exploded kit lines (mrp.bom.explode is
// explodeBom in addon-mrp), the move UoMs, and the 'Product Unit' precision.
// Odoo rounds with each UoM's own rounding; this port uses the Product Unit
// decimal precision like the other pure ports in this repo.

import { computeQuantity, isZeroProductUnit, roundProductUnit } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

/** The move facts _compute_kit_quantities reads. */
export interface KitQuantityMove {
  readonly id: bigint;
  /** move.bom_line_id. */
  readonly bomLineId: bigint | null;
  readonly picked: boolean;
  /** move.quantity, in the move UoM. */
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
  /** move.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** move.product_qty, the demand in the product UoM. */
  readonly productQty: number;
  /** move.move_orig_ids. */
  readonly moveOrigIds: readonly bigint[];
}

/** One exploded BoM line: (bom_line, bom_line_data) from mrp.bom.explode. */
export interface KitQuantityLine {
  readonly bomLineId: bigint;
  /** bom_line.product_id.type. */
  readonly productType: string;
  /** bom_line.uom_id. */
  readonly uom: UnitOfMeasure;
  /** bom_line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** bom_line_data['qty'], in the line UoM. */
  readonly qty: number;
  /** bom_line_data['original_qty'], the quantity passed to explode. */
  readonly originalQty: number;
}

export interface KitQuantityInput {
  /** kit_bom.product_qty. */
  readonly kitBomProductQty: number;
  /** Lines from exploding kitQty / kitBomProductQty through the kit BoM. */
  readonly lines: readonly KitQuantityLine[];
  readonly moves: readonly KitQuantityMove[];
  readonly incomingMoveIds: ReadonlySet<bigint>;
  readonly outgoingMoveIds: ReadonlySet<bigint>;
  /** 'Product Unit' decimal precision. */
  readonly uomDigits: number;
}

function moveQty(move: KitQuantityMove, uomDigits: number): number {
  if (!move.picked) return move.productQty;
  return computeQuantity(move.uom, move.quantity, move.productUom, {
    digits: uomDigits,
    roundingMethod: 'HALF-UP',
  });
}

/** A recordset difference: drop moves that appear in any move_orig_ids. */
function finalMoves(moves: readonly KitQuantityMove[]): readonly KitQuantityMove[] {
  const origIds = new Set<bigint>();
  for (const move of moves) {
    for (const id of move.moveOrigIds) origIds.add(id);
  }
  return moves.filter((move) => !origIds.has(move.id));
}

function sumMoves(moves: readonly KitQuantityMove[], uomDigits: number): number {
  return moves.reduce((sum, move) => sum + moveQty(move, uomDigits), 0);
}

/**
 * _compute_kit_quantities (stock_move.py:601-655): a ratio processed/needed is
 * computed per component and the smallest one defines the kit quantity
 * delivered or received, floored because a partial kit does not make sense. A
 * component without any move makes the whole kit zero. Service components and
 * zero-quantity components are skipped, as Odoo does.
 */
export function computeKitQuantities(input: KitQuantityInput): number {
  if (input.kitBomProductQty === 0) {
    throw new Error('float division by zero: BoM batch size is zero');
  }
  const ratios: number[] = [];
  for (const line of input.lines) {
    if (line.productType === 'service') continue;
    if (isZeroProductUnit(line.qty, input.uomDigits)) continue;
    const lineMoves = input.moves.filter((move) => move.bomLineId === line.bomLineId);
    if (lineMoves.length === 0) return 0;
    if (line.originalQty === 0) continue;
    const uomQtyPerKit = line.qty / line.originalQty;
    const qtyPerKit = computeQuantity(
      line.uom,
      uomQtyPerKit / input.kitBomProductQty,
      line.productUom,
      { round: false },
    );
    if (!qtyPerKit) continue;
    const incomingQty = sumMoves(
      finalMoves(lineMoves.filter((move) => input.incomingMoveIds.has(move.id))),
      input.uomDigits,
    );
    const outgoingQty = sumMoves(
      finalMoves(lineMoves.filter((move) => input.outgoingMoveIds.has(move.id))),
      input.uomDigits,
    );
    ratios.push(roundProductUnit((incomingQty - outgoingQty) / qtyPerKit, input.uomDigits));
  }
  if (ratios.length === 0) return 0;
  return Math.floor(Math.min(...ratios));
}
