// Pure port of the sale_mrp extension of _prepare_qty_delivered.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:50-68.
// Move searches, UoM records and the BoM explosion are caller inputs.

import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeKitQuantities } from './kit-quantities';
import type { KitQuantityLine, KitQuantityMove } from './kit-quantities';
import { classifyKitDeliveryMoves } from './kit-moves';
import type { KitDeliveryMove } from './kit-moves';

/** A resolved mrp.bom for a kit. */
export interface KitDeliveredBom {
  readonly id: bigint;
  /** mrp.bom.product_id, null when the BoM targets a template. */
  readonly productId: bigint | null;
  readonly productTemplateId: bigint;
  readonly type: string;
  readonly uom: UnitOfMeasure;
  readonly productQty: number;
}

/** A sale line move with the facts of both the kit quantities and the filters. */
export interface KitDeliveredMove extends KitQuantityMove, KitDeliveryMove {
  readonly state: string;
  /** move.bom_line_id.bom_id. */
  readonly bomId: bigint | null;
  readonly locationDestUsage: string;
  readonly date: Date;
}

export interface KitQtyDeliveredInput {
  readonly qtyDeliveredMethod: string;
  readonly productId: bigint;
  readonly productTemplateId: bigint;
  /** line.product_uom_id. */
  readonly productUom: UnitOfMeasure;
  readonly productUomQty: number;
  /** 'Product Unit' decimal precision. */
  readonly uomDigits: number;
  /** line.move_ids. */
  readonly moves: readonly KitDeliveredMove[];
  /** Every BoM a move can point to, and the one _bom_find can return. */
  readonly bomById: ReadonlyMap<bigint, KitDeliveredBom>;
  /** mrp.bom._bom_find(product, company, bom_type='phantom')[product]. */
  readonly findPhantomBom: KitDeliveredBom | null;
  /** explodeBom for the BoM at the given quantity, flattened to kit lines. */
  readonly explodeLines: (bomId: bigint, quantity: number) => readonly KitQuantityLine[];
  /** Context accrual_entry_date, null when not accruing. */
  readonly accrualEntryDate?: Date | null;
  /** fields.Date.context_today(move, move.date); defaults to the move date. */
  readonly contextToday?: (date: Date) => Date;
  /** delivered_qties[line] from sale's super(). */
  readonly baseQty: number;
}

/**
 * _prepare_qty_delivered: for a stock-move line, the kit BoM of the non-cancelled
 * moves is preferred (the one matching the sold product or template), else the
 * phantom BoM found for the product. Done moves outside inventory (and after the
 * accrual date when set) are turned into a kit quantity and converted to the line
 * UoM. Without any relevant BoM but with kit moves, Odoo applies an
 * all-or-nothing policy: the ordered quantity when every move is done to a
 * customer, zero otherwise. Any other line keeps the super() quantity.
 */
export function prepareKitQtyDelivered(input: KitQtyDeliveredInput): number {
  if (input.qtyDeliveredMethod !== 'stock_move') return input.baseQty;

  const bomIds: bigint[] = [];
  for (const move of input.moves) {
    if (move.state === 'cancel' || move.bomId === null) continue;
    if (!bomIds.includes(move.bomId)) bomIds.push(move.bomId);
  }

  let relevantBom: KitDeliveredBom | null = null;
  for (const bomId of bomIds) {
    const bom = input.bomById.get(bomId);
    if (bom === undefined) continue;
    if (
      bom.type === 'phantom' &&
      (bom.productId === input.productId ||
        (bom.productTemplateId === input.productTemplateId && bom.productId === null))
    ) {
      relevantBom = bom;
      break;
    }
  }
  if (relevantBom === null) relevantBom = input.findPhantomBom;

  if (relevantBom !== null) {
    if (relevantBom.productQty === 0) {
      throw new Error('float division by zero: BoM batch size is zero');
    }
    const filters = classifyKitDeliveryMoves(input.moves);
    const accrualEntryDate = input.accrualEntryDate ?? null;
    const contextToday = input.contextToday ?? ((date: Date) => date);
    const moves = input.moves.filter(
      (move) =>
        move.state === 'done' &&
        move.locationDestUsage !== 'inventory' &&
        (accrualEntryDate === null ||
          contextToday(move.date).getTime() <= accrualEntryDate.getTime()),
    );
    const orderQty = computeQuantity(input.productUom, input.productUomQty, relevantBom.uom, {
      digits: input.uomDigits,
    });
    const qtyDelivered = computeKitQuantities({
      kitBomProductQty: relevantBom.productQty,
      lines: input.explodeLines(relevantBom.id, orderQty / relevantBom.productQty),
      moves,
      incomingMoveIds: filters.incomingMoveIds,
      outgoingMoveIds: filters.outgoingMoveIds,
      uomDigits: input.uomDigits,
    });
    return (
      input.baseQty +
      computeQuantity(relevantBom.uom, qtyDelivered, input.productUom, {
        digits: input.uomDigits,
      })
    );
  }

  if (bomIds.length > 0) {
    const allDoneToCustomer = input.moves.every(
      (move) => move.state === 'done' && move.locationDestUsage === 'customer',
    );
    return allDoneToCustomer ? input.productUomQty : 0;
  }
  return input.baseQty;
}
