// Pure ports of the Odoo 20 stock_account unit-price decisions.
// Source: odoo-old/addons/stock_account/models/stock_move.py (pinned 20.0).
//   _get_price_unit              :401-425
//   _get_price_unit_delivery     :935-953
//   _get_price_unit_dropshipped  :955-959
//   _get_value_from_returns      :702-711
//   _get_value_from_std_price    :713-729
//   _get_value_from_previous_company :731-741

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/**
 * One move as the price-unit helpers see it. The valued quantities are the
 * already-resolved `_get_valued_qty` results (stock_move.py:661-675); the
 * UoM pair is move.uom_id / move.product_id.uom_id.
 */
export interface PriceUnitMove {
  readonly productId: bigint;
  /** move.value (signed: negative for an out move). */
  readonly value: number;
  readonly isStorable: boolean;
  readonly isOut: boolean;
  /** move.quantity, in the move UoM. */
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
  readonly productUom: UnitOfMeasure;
  /** move._get_valued_qty(signed=True). */
  readonly valuedQtySigned: number;
  /** move._get_valued_qty(). */
  readonly valuedQty: number;
  /** move._get_value() for a non-storable (consumable) move. */
  readonly consumableValue?: number;
}

export interface PriceUnitProduct {
  readonly standardPrice: number;
}

export interface PriceUnitInput {
  readonly moves: readonly PriceUnitMove[];
  /** Required when the moves span several products (a kit). */
  readonly product?: PriceUnitProduct;
  readonly includeConsigned?: boolean;
  readonly includeConsumable?: boolean;
  /** 'Product Unit' precision, required when a UoM conversion rounds. */
  readonly digits?: number;
}

function toProductUom(move: PriceUnitMove, digits: number | undefined): number {
  return computeQuantity(move.uom, move.quantity, move.productUom, { digits });
}

/**
 * _get_price_unit (stock_move.py:401-425): total value over total valued
 * quantity. A kit (several products) uses the finished product's standard
 * price. Consigned quantities are divided by the signed moved quantity, and
 * consumables are valued at their own value while the denominator stays
 * unsigned.
 */
export function computePriceUnit(input: PriceUnitInput): number {
  const productIds = new Set(input.moves.map((move) => move.productId));
  if (productIds.size > 1) {
    if (!input.product) {
      throw new Error(
        'Product should be passed as an argument in order to get the unit price for moves in a kit.',
      );
    }
    return input.product.standardPrice;
  }

  let totalValue = input.moves.reduce((sum, move) => sum + move.value, 0);
  let totalQuantity: number;
  if (input.includeConsumable) {
    totalValue = input.moves.reduce(
      (sum, move) => sum + (move.isStorable ? Math.abs(move.value) : (move.consumableValue ?? 0)),
      0,
    );
    totalQuantity = input.moves.reduce((sum, move) => sum + toProductUom(move, input.digits), 0);
  } else if (input.includeConsigned) {
    totalQuantity = input.moves.reduce(
      (sum, move) => sum + toProductUom(move, input.digits) * (move.isOut ? -1 : 1),
      0,
    );
  } else {
    totalQuantity = input.moves.reduce((sum, move) => sum + move.valuedQtySigned, 0);
  }
  return totalQuantity ? totalValue / totalQuantity : 0;
}

/**
 * _get_price_unit_dropshipped (stock_move.py:955-959): total value over
 * total valued quantity of the dropshipped moves.
 */
export function computePriceUnitDropshipped(
  moves: readonly { readonly value: number; readonly valuedQty: number }[],
): number {
  const totalValue = moves.reduce((sum, move) => sum + move.value, 0);
  const totalQuantity = moves.reduce((sum, move) => sum + move.valuedQty, 0);
  return totalQuantity ? totalValue / totalQuantity : 0;
}

export interface DeliveryMove extends PriceUnitMove {
  readonly isDropshipped: boolean;
  readonly isIn: boolean;
  readonly originReturned: boolean;
  readonly toRefund: boolean;
}

export interface DeliveryPriceUnitInput {
  readonly moves: readonly DeliveryMove[];
  readonly product?: PriceUnitProduct;
  readonly digits?: number;
}

/**
 * _get_price_unit_delivery (stock_move.py:935-953): a weighted average of the
 * dropshipped moves and the delivery moves, the latter net of the returned
 * quantities that are deducted from the delivered quantity.
 */
export function computePriceUnitDelivery(input: DeliveryPriceUnitInput): number {
  const dropshipMoves = input.moves.filter((move) => move.isDropshipped);
  const dropshipQuantity = dropshipMoves.reduce((sum, move) => sum + move.valuedQty, 0);
  const dropshipPriceUnit = computePriceUnitDropshipped(dropshipMoves);

  const regularMoves = input.moves.filter((move) => !move.isDropshipped && move.isOut);
  const regularQuantity = regularMoves.reduce((sum, move) => sum + move.valuedQty, 0);
  let regularValue =
    regularQuantity *
    computePriceUnit({ moves: regularMoves, product: input.product, digits: input.digits });

  const returnedMoves = input.moves.filter(
    (move) => !move.isDropshipped && move.isIn && move.originReturned && move.toRefund,
  );
  const returnedQuantity = returnedMoves.reduce((sum, move) => sum + move.valuedQty, 0);
  regularValue -=
    returnedQuantity *
    computePriceUnit({ moves: returnedMoves, product: input.product, digits: input.digits });

  const totalQuantity = dropshipQuantity + regularQuantity - returnedQuantity;
  if (!totalQuantity) {
    return computePriceUnit({ moves: input.moves, product: input.product, digits: input.digits });
  }
  return (dropshipQuantity * dropshipPriceUnit + regularValue) / totalQuantity;
}

export interface ValueFromStdPriceInput {
  readonly quantity: number;
  /** The forced standard price, when the caller has one. */
  readonly standardPrice?: number;
  readonly productStandardPrice: number;
  readonly lotValuated: boolean;
  readonly lotCount: number;
  readonly lotStandardPrice?: number;
  readonly costMethod: 'standard' | 'average' | 'fifo';
  readonly valuedQty: number;
  readonly moveValue: number;
}

/**
 * _get_value_from_std_price (stock_move.py:713-729): quantity at the standard
 * price, preferring the lot price for a single-lot valuation and falling back
 * to the move's own unit value for a zero-price FIFO move.
 */
export function computeValueFromStdPrice(input: ValueFromStdPriceInput): number {
  let standardPrice = input.standardPrice ? input.standardPrice : input.productStandardPrice;
  if (input.lotValuated && input.lotCount === 1) {
    standardPrice = input.lotStandardPrice ?? 0;
  } else if (!standardPrice && input.costMethod === 'fifo') {
    standardPrice = input.valuedQty ? input.moveValue / input.valuedQty : standardPrice;
  }
  return standardPrice * input.quantity;
}

export interface ValueFromReturnsInput {
  readonly quantity: number;
  readonly originIsOut: boolean;
  readonly originValuedQty: number;
  readonly originValue: number;
}

/**
 * _get_value_from_returns (stock_move.py:702-711): a return of an out move is
 * worth the origin move's unit value times the returned quantity; otherwise
 * the valuation data is empty (zero).
 */
export function computeValueFromReturns(input: ValueFromReturnsInput): number {
  if (!input.originIsOut) return 0;
  return input.originValuedQty
    ? Math.abs((input.originValue * input.quantity) / input.originValuedQty)
    : 0;
}

export interface ValueFromPreviousCompanyInput {
  readonly quantity: number;
  readonly hasOriginMoves: boolean;
  readonly sameCompany: boolean;
  readonly originMoveCount: number;
  readonly originQuantity: number;
  readonly originValue: number;
}

/**
 * _get_value_from_previous_company (stock_move.py:731-741): a move with a
 * single origin move in another company takes the origin value, inverted
 * (the origin value is signed from the other operation) and prorated by the
 * moved quantity.
 */
export function computeValueFromPreviousCompany(input: ValueFromPreviousCompanyInput): number {
  if (!input.hasOriginMoves || input.sameCompany || input.originMoveCount > 1) return 0;
  return input.originQuantity
    ? (-1 * input.originValue * input.quantity) / input.originQuantity
    : 0;
}
