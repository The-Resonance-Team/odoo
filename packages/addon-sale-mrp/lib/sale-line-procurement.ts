// Pure port of the sale_mrp extension of _get_qty_procurement.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:132-151.
// The BoM search, the moves and the previous quantities are caller inputs.

import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeKitQuantities } from './kit-quantities';
import type { KitQuantityLine, KitQuantityMove } from './kit-quantities';
import { classifyKitMoves } from './kit-moves';
import type { KitFilterMove } from './kit-moves';

/** A move carrying both the kit quantity and the filter facts. */
export interface KitProcurementMove extends KitQuantityMove, KitFilterMove {}

export interface KitProcurementInput {
  readonly lineId: bigint;
  /** The phantom BoM found for the product, null when there is none. */
  readonly bom: { readonly uom: UnitOfMeasure; readonly productQty: number } | null;
  /** line.move_ids. */
  readonly moves: readonly KitProcurementMove[];
  /**
   * explodeBom for the kit BoM at the kit quantity (the ordered quantity
   * already divided by the BoM batch size), flattened to kit lines.
   */
  readonly explodeLines: (kitQuantity: number) => readonly KitQuantityLine[];
  /** previous_product_uom_qty, null when not provided (an empty map is falsy in Odoo). */
  readonly previousProductUomQtyByLine: ReadonlyMap<bigint, number> | null;
  readonly productUomQty: number;
  readonly productUom: UnitOfMeasure;
  /** 'Product Unit' decimal precision. */
  readonly uomDigits: number;
}

/**
 * _get_qty_procurement: for a kit with moves, the ordered quantity (or the
 * previous one) is converted to the BoM UoM and run through the kit quantity
 * computation, then converted back to the line UoM. Without moves but with
 * previous quantities, the previous quantity is returned. null means Odoo
 * falls back on super().
 */
export function computeKitQtyProcurement(input: KitProcurementInput): number | null {
  const previousMap = input.previousProductUomQtyByLine;
  if (input.bom !== null && input.moves.length > 0) {
    const filters = classifyKitMoves(input.moves);
    const moves = input.moves.filter(
      (move) => move.state !== 'cancel' && move.locationDestUsage !== 'inventory',
    );
    let orderQty = input.productUomQty;
    if (previousMap !== null && previousMap.size > 0) {
      orderQty = previousMap.get(input.lineId) ?? 0;
    }
    const bomOrderQty = computeQuantity(input.productUom, orderQty, input.bom.uom, {
      digits: input.uomDigits,
    });
    if (input.bom.productQty === 0) {
      throw new Error('float division by zero: BoM batch size is zero');
    }
    const qty = computeKitQuantities({
      kitBomProductQty: input.bom.productQty,
      lines: input.explodeLines(bomOrderQty / input.bom.productQty),
      moves,
      incomingMoveIds: filters.incomingMoveIds,
      outgoingMoveIds: filters.outgoingMoveIds,
      uomDigits: input.uomDigits,
    });
    return computeQuantity(input.bom.uom, qty, input.productUom, {
      digits: input.uomDigits,
    });
  }
  if (input.bom !== null && previousMap !== null && previousMap.size > 0) {
    return previousMap.get(input.lineId) ?? null;
  }
  return null;
}
