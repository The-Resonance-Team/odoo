// Pure ports of the stock_account common valuation helpers of stock.move.
// Source: odoo-old/addons/stock_account/models/stock_move.py (pinned
// 67611077d3ee):
//   _get_price_unit :401-425
//   _get_valued_qty :661-675
// The UoM conversions, the move-line gathers, `_get_value()` and the
// `_is_in`/`_is_out` decisions are ORM reads: the caller resolves them.

import type { MoveState } from '@odoo/addon-stock';

/** The `stock.move.state` selection (stock/models/stock_move.py:107-121), shared with addon-stock. */
export type StockMoveState = MoveState;

/** One stock.move projected to the values `_get_valued_qty` reads. */
export interface ValuedQtyMove {
  /** stock.move.state. */
  readonly state: MoveState;
  /** The stored `is_in` flag (only meaningful for a done move). */
  readonly isIn: boolean;
  /** The stored `is_out` flag (only meaningful for a done move). */
  readonly isOut: boolean;
  /** The stored `is_dropship` flag. */
  readonly isDropship: boolean;
  /** `_is_in()` of a non-done move. */
  readonly computedIsIn: boolean;
  /** `_is_out()` of a non-done move. */
  readonly computedIsOut: boolean;
  /** Sum of `_get_in_move_lines(lot).mapped('quantity_product_uom')`. */
  readonly inMoveLinesQuantity: number;
  /** Sum of `_get_out_move_lines(lot).mapped('quantity_product_uom')`. */
  readonly outMoveLinesQuantity: number;
  /** `uom_id._compute_quantity(quantity, product_id.uom_id)`. */
  readonly quantityProductUom: number;
  /** Sum of the `quantity_product_uom` of the move lines of the requested lot. */
  readonly lotMoveLinesQuantity: number;
}

export interface ValuedQtyOptions {
  /** True when a lot was requested: the dropship branch reads the lot move lines. */
  readonly hasLot?: boolean;
  /** True for `_get_valued_qty(signed=True)`: an out quantity is negative. */
  readonly signed?: boolean;
}

/**
 * `_get_valued_qty` (:661-675): the quantity valued on the move. A done move
 * trusts its stored `is_in`/`is_out`; a non-done move asks `_is_in()`/`_is_out()`.
 * An out quantity is negated when `signed` is set, so it stays consistent with
 * the (also negative) out value. A dropshipped move values its moved quantity,
 * or its lot move lines when a lot is given. Anything else values zero.
 */
export function computeValuedQty(move: ValuedQtyMove, options: ValuedQtyOptions = {}): number {
  const hasLot = options.hasLot ?? false;
  const signed = options.signed ?? false;
  if ((move.state === 'done' && move.isIn) || (move.state !== 'done' && move.computedIsIn)) {
    return move.inMoveLinesQuantity;
  }
  if ((move.state === 'done' && move.isOut) || (move.state !== 'done' && move.computedIsOut)) {
    return signed ? -move.outMoveLinesQuantity : move.outMoveLinesQuantity;
  }
  if (move.isDropship) {
    return hasLot ? move.lotMoveLinesQuantity : move.quantityProductUom;
  }
  return 0;
}

/** One stock.move projected to the values `_get_price_unit` reads. */
export interface PriceUnitMove {
  /** `product_id`. */
  readonly productId: bigint | null;
  /** `value`. */
  readonly value: number;
  /** `product_id.is_storable`. */
  readonly isStorable: boolean;
  /** `is_out`. */
  readonly isOut: boolean;
  /** `uom_id._compute_quantity(quantity, product_id.uom_id)`. */
  readonly quantityProductUom: number;
  /** `_get_valued_qty(signed=True)`. */
  readonly valuedQtySigned: number;
  /** `_get_value()`, read only for a non-storable move by include_consumable. */
  readonly consumableValue?: number;
}

export interface PriceUnitOptions {
  /** `product.standard_price`, required when the moves span several products. */
  readonly productStandardPrice?: number;
  readonly includeConsigned?: boolean;
  readonly includeConsumable?: boolean;
}

/** The ValidationError message of `_get_price_unit` when a kit move has no product. */
export const MULTI_PRODUCT_PRICE_UNIT_ERROR =
  'Product should be passed as an argument in order to get the unit price for moves in a kit.';

/**
 * `_get_price_unit` (:401-425): the unit price valuing a set of moves. Moves of
 * several products need the finished product and use its standard price.
 * Otherwise the total value is divided by:
 * - include_consumable: the moved quantity, valuing a consumable at `_get_value()`
 *   and a storable at the absolute stored value;
 * - include_consigned: the moved quantity, negative for an out move, so the
 *   consigned share carries no cost;
 * - default: the signed valued quantity.
 * A zero denominator gives 0.
 */
export function computePriceUnit(
  moves: readonly PriceUnitMove[],
  options: PriceUnitOptions = {},
): number {
  const productIds = new Set(
    moves.map((move) => move.productId).filter((id): id is bigint => id !== null),
  );
  if (productIds.size > 1) {
    if (options.productStandardPrice === undefined) {
      throw new Error(MULTI_PRODUCT_PRICE_UNIT_ERROR);
    }
    return options.productStandardPrice;
  }
  let totalValue = moves.reduce((sum, move) => sum + move.value, 0);
  let totalQty: number;
  if (options.includeConsumable) {
    totalValue = moves.reduce(
      (sum, move) => sum + (move.isStorable ? Math.abs(move.value) : (move.consumableValue ?? 0)),
      0,
    );
    totalQty = moves.reduce((sum, move) => sum + move.quantityProductUom, 0);
  } else if (options.includeConsigned) {
    totalQty = moves.reduce(
      (sum, move) => sum + move.quantityProductUom * (move.isOut ? -1 : 1),
      0,
    );
  } else {
    totalQty = moves.reduce((sum, move) => sum + move.valuedQtySigned, 0);
  }
  return totalQty ? totalValue / totalQty : 0;
}
