// Pure ports of Odoo 20 purchase_stock purchase.order.line move preparation
// and procurement quantities.
// Source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
//   _get_move_dests_initial_demand :227-230
//   _prepare_stock_moves        :232-263
//   _get_stock_move_price_unit  :265-288
//   _get_qty_procurement        :290-300
//   _get_outgoing_incoming_moves :453-464
// plus stock/models/product.py _adjust_uom_quantities (:1383-1394), used by
// _prepare_stock_moves.
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. UoM conversion comes from @odoo/addon-uom and the discounted
// price from @odoo/addon-purchase.

import { computePurchaseLinePriceUnitDiscounted } from '@odoo/addon-purchase';
import {
  compareProductUnit,
  computePrice,
  computeQuantity,
  isZeroProductUnit,
  type UnitOfMeasure,
} from '@odoo/addon-uom';
import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

export interface AdjustUomInput {
  readonly qty: number;
  /** self: the line UoM. */
  readonly lineUom: UnitOfMeasure;
  /** quant_uom: the product UoM. */
  readonly quantUom: UnitOfMeasure;
  /** stock.propagate_uom system parameter. */
  readonly propagateUom: boolean;
  readonly digits: number;
}

/**
 * _adjust_uom_quantities (stock/models/product.py:1383-1394): without
 * propagate_uom the quantity is converted to the quant UoM; with it the UoM is
 * kept and the quantity only rounded. Both round HALF-UP.
 */
export function adjustUomQuantities(input: AdjustUomInput): {
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
} {
  if (!input.propagateUom) {
    return {
      quantity: computeQuantity(input.lineUom, input.qty, input.quantUom, {
        digits: input.digits,
        roundingMethod: 'HALF-UP',
      }),
      uom: input.quantUom,
    };
  }
  return {
    quantity: computeQuantity(input.lineUom, input.qty, input.lineUom, {
      digits: input.digits,
      roundingMethod: 'HALF-UP',
    }),
    uom: input.lineUom,
  };
}

export interface MoveDest {
  readonly state: string;
  readonly locationDestUsage: string;
  /** product_qty, already in the product UoM. */
  readonly productQty: number;
  /** _is_purchase_return(), read when preparing the moves. */
  readonly isPurchaseReturn?: boolean;
}

/**
 * _get_move_dests_initial_demand (purchase_order_line.py:227-230): the demand
 * of the destination moves that are not cancelled and do not return to a
 * supplier, converted to the line UoM.
 */
export function computeMoveDestsInitialDemand(input: {
  readonly moveDests: readonly MoveDest[];
  readonly productUom: UnitOfMeasure;
  readonly lineUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  const total = input.moveDests
    .filter((move) => move.state !== 'cancel' && move.locationDestUsage !== 'supplier')
    .reduce((sum, move) => sum + move.productQty, 0);
  return computeQuantity(input.productUom, total, input.lineUom, {
    digits: input.digits,
    roundingMethod: 'HALF-UP',
  });
}

export interface PreparedStockMove {
  readonly pickingId: bigint | null;
  readonly priceUnit: number;
  readonly productUomQty: number;
  readonly uom: UnitOfMeasure;
  /** False for the extra move, which must not attach to destination moves. */
  readonly attachToDest: boolean;
}

export interface PrepareStockMovesInput {
  readonly productType: string;
  readonly productQty: number;
  /** _get_qty_procurement(). */
  readonly qtyProcurement: number;
  readonly productUom: UnitOfMeasure;
  readonly lineUom: UnitOfMeasure;
  readonly digits: number;
  readonly priceUnit: number;
  readonly pickingId?: bigint | null;
  readonly moveDests: readonly MoveDest[];
  readonly propagateUom: boolean;
}

/**
 * _prepare_stock_moves (purchase_order_line.py:232-263): only a consumable
 * product gets moves. The quantity already procured is subtracted; the demand
 * of destination moves is attached first and any remaining quantity becomes an
 * extra unattached move. A zero quantity adds no move.
 */
export function prepareStockMoves(input: PrepareStockMovesInput): PreparedStockMove[] {
  if (input.productType !== 'consu') return [];
  const moveDests = input.moveDests.filter(
    (move) => move.state !== 'cancel' && !move.isPurchaseReturn,
  );
  const initialDemand = computeMoveDestsInitialDemand({
    moveDests,
    productUom: input.productUom,
    lineUom: input.lineUom,
    digits: input.digits,
  });
  const qtyToAttach = moveDests.length ? initialDemand - input.qtyProcurement : 0;
  const result: PreparedStockMove[] = [];
  let qtyToPush = input.productQty - input.qtyProcurement;
  if (compareProductUnit(qtyToAttach, 0, input.digits) > 0) {
    qtyToPush = input.productQty - initialDemand;
    const adjusted = adjustUomQuantities({
      qty: qtyToAttach,
      lineUom: input.lineUom,
      quantUom: input.productUom,
      propagateUom: input.propagateUom,
      digits: input.digits,
    });
    result.push({
      pickingId: input.pickingId ?? null,
      priceUnit: input.priceUnit,
      productUomQty: adjusted.quantity,
      uom: adjusted.uom,
      attachToDest: true,
    });
  }
  if (!isZeroProductUnit(qtyToPush, input.digits)) {
    const adjusted = adjustUomQuantities({
      qty: qtyToPush,
      lineUom: input.lineUom,
      quantUom: input.productUom,
      propagateUom: input.propagateUom,
      digits: input.digits,
    });
    result.push({
      pickingId: input.pickingId ?? null,
      priceUnit: input.priceUnit,
      productUomQty: adjusted.quantity,
      uom: adjusted.uom,
      attachToDest: false,
    });
  }
  return result;
}

export interface StockMovePriceUnitInput {
  /** price_unit before the discount. */
  readonly priceUnit: number;
  readonly discount: number;
  /** product_qty. */
  readonly productQty: number;
  readonly taxIds: readonly (TaxInput | GroupTaxInput)[];
  /** currency rounding of the order currency. */
  readonly currencyRounding: number;
  readonly lineUom: UnitOfMeasure;
  readonly productUom: UnitOfMeasure;
  /** order.currency_id._convert(...); identity when the currencies match. */
  readonly convertCurrency?: ((price: number) => number) | null;
}

/**
 * _get_stock_move_price_unit (purchase_order_line.py:265-288): the discounted
 * line price, then the untaxed amount per unit (round_globally), converted
 * from the line UoM to the product UoM, then to the company currency.
 */
export function computeStockMovePriceUnit(input: StockMovePriceUnitInput): number {
  let priceUnit = computePurchaseLinePriceUnitDiscounted(input.priceUnit, input.discount);
  if (input.taxIds.length > 0) {
    const qty = input.productQty || 1;
    const { totalVoid } = computeAll({
      priceUnit,
      quantity: qty,
      taxes: input.taxIds,
      precisionRounding: input.currencyRounding,
      roundingMethod: 'round_globally',
    });
    priceUnit = totalVoid / qty;
  }
  if (input.lineUom.id !== input.productUom.id) {
    priceUnit = computePrice(priceUnit, input.lineUom, input.productUom);
  }
  if (input.convertCurrency) priceUnit = input.convertCurrency(priceUnit);
  return priceUnit;
}

export interface ProcurementMove {
  readonly state: string;
  /** move.quantity, in move.uom_id. */
  readonly quantity: number;
  /** move.product_uom_qty, in move.uom_id. */
  readonly productUomQty: number;
  readonly uom: UnitOfMeasure;
}

/**
 * _get_qty_procurement (purchase_order_line.py:290-300): done moves count
 * their real quantity and open moves their demand; outgoing moves subtract and
 * incoming moves add, in the line UoM.
 */
export function computeQtyProcurement(input: {
  readonly outgoing: readonly ProcurementMove[];
  readonly incoming: readonly ProcurementMove[];
  readonly lineUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  const toLineUom = (move: ProcurementMove): number =>
    computeQuantity(
      move.uom,
      move.state === 'done' ? move.quantity : move.productUomQty,
      input.lineUom,
      {
        digits: input.digits,
        roundingMethod: 'HALF-UP',
      },
    );
  let qty = 0;
  for (const move of input.outgoing) qty -= toLineUom(move);
  for (const move of input.incoming) qty += toLineUom(move);
  return qty;
}

export interface ChainMoveFacts {
  readonly state: string;
  readonly productId: bigint;
  readonly locationDestUsage: string;
  readonly isPurchaseReturn: boolean;
  readonly toRefund: boolean;
  readonly originReturnedMoveId: bigint | null;
}

/**
 * _get_outgoing_incoming_moves (purchase_order_line.py:453-464): among the
 * non-cancelled moves of the line's product that do not end in inventory, a
 * purchase return (refunded or without origin) leaves; a move not going to a
 * supplier enters when it has no origin or its origin is refunded.
 */
export function classifyOutgoingIncomingMoves<T extends ChainMoveFacts>(
  moves: readonly T[],
  productId: bigint,
): { readonly outgoing: T[]; readonly incoming: T[] } {
  const outgoing: T[] = [];
  const incoming: T[] = [];
  for (const move of moves) {
    if (move.state === 'cancel' || move.locationDestUsage === 'inventory') continue;
    if (move.productId !== productId) continue;
    if (move.isPurchaseReturn && (move.toRefund || !move.originReturnedMoveId)) {
      outgoing.push(move);
    } else if (move.locationDestUsage !== 'supplier') {
      if (!move.originReturnedMoveId || move.toRefund) incoming.push(move);
    }
  }
  return { outgoing, incoming };
}
