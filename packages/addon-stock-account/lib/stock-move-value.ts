// Pure ports of Odoo 20 stock.move valuation quantities.
// Sources: odoo-old/addons/stock_account/models/stock_move.py
//   _compute_remaining_value   :163-173
//   _get_valued_qty            :661-675
//
// The functions take plain values: no recordset, ORM cache, database or
// access.

import type { MoveState } from '@odoo/addon-stock';

import type { CostMethod } from './types';

export interface RemainingValueInput {
  readonly isIn: boolean;
  readonly costMethod: CostMethod;
  /** move.remaining_qty. */
  readonly remainingQty: number;
  /** move.quantity. */
  readonly quantity: number;
  /** move.value. */
  readonly value: number;
  /** move.standard_price. */
  readonly standardPrice: number;
}

/**
 * _compute_remaining_value (stock_move.py:163-173): only an incoming move
 * keeps a remaining value. FIFO prorates the move value by the remaining
 * quantity, every other cost method uses the standard price.
 */
export function computeRemainingValue(input: RemainingValueInput): number {
  if (!input.isIn) return 0;
  if (input.costMethod === 'fifo') {
    const ratio = input.quantity ? input.remainingQty / input.quantity : 0;
    return ratio ? ratio * input.value : 0;
  }
  return input.remainingQty * input.standardPrice;
}

export interface ValuedQtyInput {
  readonly state: MoveState;
  /** The stored is_in field. */
  readonly isIn: boolean;
  /** _is_in() resolved for the current move lines. */
  readonly isInNow: boolean;
  /** The stored is_out field. */
  readonly isOut: boolean;
  /** _is_out() resolved for the current move lines. */
  readonly isOutNow: boolean;
  /** The stored is_dropship field. */
  readonly isDropship: boolean;
  /** Sum of quantity_product_uom over _get_in_move_lines(lot). */
  readonly inLineQuantity: number;
  /** Sum of quantity_product_uom over _get_out_move_lines(lot). */
  readonly outLineQuantity: number;
  /** uom_id._compute_quantity(quantity, product_id.uom_id) for a dropship. */
  readonly dropshipQuantity: number;
  /** When true an outgoing quantity is returned negative, matching its value. */
  readonly signed?: boolean;
}

/**
 * _get_valued_qty (stock_move.py:661-675): the quantity a move values. A
 * done move uses its stored direction fields, a non-done move recomputes the
 * direction from its lines, a dropship uses its converted quantity and
 * anything else values nothing.
 */
export function computeValuedQty(input: ValuedQtyInput): number {
  if ((input.state === 'done' && input.isIn) || (input.state !== 'done' && input.isInNow)) {
    return input.inLineQuantity;
  }
  if ((input.state === 'done' && input.isOut) || (input.state !== 'done' && input.isOutNow)) {
    return input.signed ? -input.outLineQuantity : input.outLineQuantity;
  }
  if (input.isDropship) return input.dropshipQuantity;
  return 0;
}
