// Pure ports of Odoo 20 stock.move valuation prices and value sources.
// Sources: odoo-old/addons/stock_account/models/stock_move.py
//   _get_value_from_returns          :702-711
//   _get_value_from_std_price        :713-729
//   _get_value_from_previous_company :731-741
//   _get_price_unit_delivery         :935-953
//   _get_price_unit_dropshipped      :955-959
//
// The functions take plain values: no recordset, ORM cache, database or
// access. UoM conversion comes from @odoo/addon-uom.

import { isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import type { CostMethod } from './types';

/** A value contribution: VALUATION_DICT is {value: 0, quantity: 0}. */
export interface ValuePart {
  readonly value: number;
  readonly quantity: number;
}

export interface ReturnValueInput {
  readonly originIsOut: boolean;
  readonly originValuedQty: number;
  readonly originValue: number;
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
  readonly digits: number;
}

/**
 * _get_value_from_returns (stock_move.py:702-711): a return of an outgoing
 * move is worth the origin's unit cost times the returned quantity.
 */
export function getValueFromReturns(input: ReturnValueInput): ValuePart {
  if (!input.originIsOut) return { value: 0, quantity: 0 };
  return {
    value: isZeroProductUnit(input.originValuedQty, input.digits)
      ? 0
      : Math.abs((input.originValue * input.quantity) / input.originValuedQty),
    quantity: input.quantity,
  };
}

export interface StdPriceValueInput {
  readonly quantity: number;
  /** forced_std_price, used to value a move at a past price. */
  readonly forcedStdPrice?: number;
  readonly productStandardPrice: number;
  readonly lotValuated: boolean;
  /** Number of lots on the move. */
  readonly lotCount: number;
  readonly lotStandardPrice?: number;
  readonly costMethod: CostMethod;
  /** move.value, used when FIFO has no price. */
  readonly moveValue: number;
  readonly valuedQty: number;
}

/**
 * _get_value_from_std_price (stock_move.py:713-729): the fallback value is
 * the quantity at the standard price. A single lot on a lot-valuated product
 * uses the lot price; a FIFO move without a price uses its own unit value.
 */
export function getValueFromStdPrice(input: StdPriceValueInput): ValuePart {
  let stdPrice = input.forcedStdPrice || input.productStandardPrice;
  if (input.lotValuated && input.lotCount === 1) {
    stdPrice = input.lotStandardPrice ?? 0;
  } else if (!stdPrice && input.costMethod === 'fifo' && input.valuedQty) {
    stdPrice = input.moveValue / input.valuedQty;
  }
  return { value: stdPrice * input.quantity, quantity: input.quantity };
}

export interface PreviousCompanyValueInput {
  readonly hasOriginMoves: boolean;
  readonly originCompanyId: bigint | null;
  readonly companyId: bigint;
  readonly originMoveCount: number;
  readonly originQuantity: number;
  readonly originValue: number;
  readonly quantity: number;
}

/**
 * _get_value_from_previous_company (stock_move.py:731-741): a move generated
 * for another company takes the origin move's value, inverted because the
 * origin value is signed for the opposite direction.
 */
export function getValueFromPreviousCompany(input: PreviousCompanyValueInput): ValuePart {
  if (
    !input.hasOriginMoves ||
    input.originCompanyId === input.companyId ||
    input.originMoveCount > 1
  ) {
    return { value: 0, quantity: 0 };
  }
  return {
    value: input.originQuantity ? (-input.originValue * input.quantity) / input.originQuantity : 0,
    quantity: input.quantity,
  };
}

export interface DropshipPriceMove {
  /** _get_value(). */
  readonly value: number;
  /** _get_valued_qty(). */
  readonly valuedQty: number;
}

/**
 * _get_price_unit_dropshipped (stock_move.py:955-959): the weighted unit
 * price of the dropshipped moves.
 */
export function computePriceUnitDropshipped(moves: readonly DropshipPriceMove[]): number {
  const totalValue = moves.reduce((sum, move) => sum + move.value, 0);
  const totalQty = moves.reduce((sum, move) => sum + move.valuedQty, 0);
  return totalQty ? totalValue / totalQty : 0;
}

export interface DeliveryPriceMove {
  readonly valuedQty: number;
  readonly dropshipped: boolean;
  readonly dropshippedReturned: boolean;
  readonly isOut: boolean;
  readonly isIn: boolean;
  readonly originReturned: boolean;
  readonly toRefund: boolean;
}

export interface DeliveryPriceUnitInput {
  readonly moves: readonly DeliveryPriceMove[];
  /** _get_price_unit of the dropship subset (see computePriceUnitDropshipped). */
  readonly dropshipPriceUnit: number;
  /** _get_price_unit(product) of the regular outgoing subset. */
  readonly regularPriceUnit: number;
  /** _get_price_unit(product) of the returned subset. */
  readonly returnedPriceUnit: number;
  /** _get_price_unit(product) of every move, used when nothing is left. */
  readonly fallbackPriceUnit: number;
}

/**
 * _get_price_unit_delivery (stock_move.py:935-953): the weighted price of
 * dropshipped and regular outgoing moves, minus the returns that are
 * deducted from the delivered quantity.
 */
export function computePriceUnitDelivery(input: DeliveryPriceUnitInput): number {
  const isDropshipMove = (move: DeliveryPriceMove): boolean =>
    move.dropshipped || move.dropshippedReturned;
  const dropshipQuantity = input.moves
    .filter(isDropshipMove)
    .reduce((sum, move) => sum + move.valuedQty, 0);
  const regularMoves = input.moves.filter((move) => !isDropshipMove(move) && move.isOut);
  let regularQuantity = regularMoves.reduce((sum, move) => sum + move.valuedQty, 0);
  let regularValue = regularQuantity * input.regularPriceUnit;
  const returnedMoves = input.moves.filter(
    (move) => !isDropshipMove(move) && move.isIn && move.originReturned && move.toRefund,
  );
  const returnedQuantity = returnedMoves.reduce((sum, move) => sum + move.valuedQty, 0);
  regularValue -= returnedQuantity * input.returnedPriceUnit;
  regularQuantity -= returnedQuantity;
  const totalQuantity = dropshipQuantity + regularQuantity;
  if (!totalQuantity) return input.fallbackPriceUnit;
  return (dropshipQuantity * input.dropshipPriceUnit + regularValue) / totalQuantity;
}
