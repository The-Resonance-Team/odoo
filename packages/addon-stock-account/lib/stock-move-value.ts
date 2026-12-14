// Pure port of the Odoo 20 stock.move remaining value.
// Source: odoo-old/addons/stock_account/models/stock_move.py
//   _compute_remaining_value :164-174
//
// The function takes plain values: no recordset, ORM cache, database or
// access. _get_valued_qty is ported once, in ./stock-account.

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
