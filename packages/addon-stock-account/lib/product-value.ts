// Pure ports of Odoo 20 product valuation computes.
// Sources: odoo-old/addons/stock_account/models/product.py
//   ProductTemplate._compute_lot_valuated   :30-34
//   ProductProduct._compute_value          :99-184
//   ProductProduct._run_standard           :342-377
//   ProductProduct._run_fifo               :516-560
//   ProductProduct._get_fifo_value         :632-669
//
// The functions take plain values: no recordset, ORM cache, database or
// access. The move gather and the lot/product searches stay callers' work.

import { compareProductUnit } from '@odoo/addon-uom';

export type Tracking = 'none' | 'lot' | 'serial' | false | null;

export interface LotValuatedInput {
  /** product.tracking. */
  readonly tracking: Tracking;
  /** The current lot_valuated value. */
  readonly current: boolean;
}

/**
 * _compute_lot_valuated (product.py:30-34): only lot/serial tracked products
 * can be valued by lot; for any other tracking the flag is forced to false.
 */
export function computeLotValuated(input: LotValuatedInput): boolean {
  if (input.tracking !== 'lot' && input.tracking !== 'serial') return false;
  return input.current;
}

export interface ProductAvgCostInput {
  /** product.total_value. */
  readonly totalValue: number;
  /** product._with_valuation_context().qty_available. */
  readonly qtyAvailable: number;
  /** The cost method fallback price. */
  readonly standardPrice: number;
}

/**
 * _compute_value (product.py:99-184), final assignment: the average cost is
 * the total value per available quantity, falling back to the standard price
 * when nothing is available.
 */
export function computeProductAvgCost(input: ProductAvgCostInput): number {
  return input.qtyAvailable ? input.totalValue / input.qtyAvailable : input.standardPrice;
}

export interface ProductValueRatioInput {
  /** product.qty_available (warehouse scoped). */
  readonly qtyAvailable: number;
  /** The same product's qty_available without a warehouse. */
  readonly wholeCompanyQty: number;
}

/**
 * _compute_value (product.py:99-184): when the warehouse quantity differs
 * from the whole-company quantity the product's value is prorated by this
 * ratio; otherwise the ratio is 1. Odoo takes the standard-price branch
 * before this when the whole-company quantity is zero, so a zero here is a
 * caller error rather than a ratio.
 */
export function computeProductValueRatio(input: ProductValueRatioInput): number {
  if (input.wholeCompanyQty === 0) {
    throw new Error('whole-company quantity is zero: the caller takes the standard-price branch');
  }
  return input.qtyAvailable / input.wholeCompanyQty;
}

export interface StandardProduct {
  readonly id: bigint;
  readonly qtyAvailable: number;
  readonly standardPrice: number;
}

export interface StandardValuation {
  readonly stdPrices: ReadonlyMap<bigint, number>;
  readonly values: ReadonlyMap<bigint, number>;
}

/**
 * _run_standard (product.py:342-377), non-correction branch: the standard
 * price is the product's price and the value is the available quantity times
 * it.
 */
export function runStandard(products: readonly StandardProduct[]): StandardValuation {
  const stdPrices = new Map<bigint, number>();
  const values = new Map<bigint, number>();
  for (const product of products) {
    stdPrices.set(product.id, product.standardPrice);
    values.set(product.id, product.qtyAvailable * product.standardPrice);
  }
  return { stdPrices, values };
}

export interface FifoStackMove {
  /** move._get_valued_qty(): the full valued quantity in product UoM. */
  readonly fullQty: number;
  /** move._get_valued_qty(lot): the lot share; equal to fullQty without a lot. */
  readonly valuedQty: number;
  /** move.value. */
  readonly value: number;
  /** move.quantity, read only by the FIFO price extrapolation. */
  readonly quantity: number;
}

export interface FifoStackValuationInput {
  /** product.qty_available (or lot.product_qty). */
  readonly qtyAvailable: number;
  readonly standardPrice: number;
  /** _get_fifo_stack() result, bottom of the stack first. */
  readonly stack: readonly FifoStackMove[];
  /** remaining_qty_on_first_stack_move. */
  readonly qtyOnFirstMove: number;
  readonly lotValuated: boolean;
  /** Price of the last incoming move, for a negative on-hand. */
  readonly lastInPrice?: number;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
}

export interface FifoStackValuation {
  readonly standardPrice: number;
  readonly value: number;
}

/**
 * _run_fifo (product.py:516-560), valuation loop: a negative on-hand is
 * valued at the last incoming price; otherwise the stack layers are summed,
 * the first layer prorated by its remaining quantity and lot layers by their
 * lot share. The unit price is the value per available quantity.
 */
export function computeFifoValueFromStack(input: FifoStackValuationInput): FifoStackValuation {
  if (compareProductUnit(input.qtyAvailable, 0, input.digits) < 0) {
    const standardPrice = input.lastInPrice ?? input.standardPrice;
    return { standardPrice, value: input.qtyAvailable * standardPrice };
  }
  let value = 0;
  for (const [index, move] of input.stack.entries()) {
    if (index === 0 && input.qtyOnFirstMove) {
      value += move.fullQty ? (move.value * input.qtyOnFirstMove) / move.fullQty : 0;
    } else if (input.lotValuated) {
      value += move.fullQty ? (move.value * move.valuedQty) / move.fullQty : 0;
    } else {
      value += move.value;
    }
  }
  return {
    standardPrice: input.qtyAvailable ? value / input.qtyAvailable : input.standardPrice,
    value,
  };
}

export interface FifoValueInput {
  readonly quantity: number;
  readonly stack: readonly FifoStackMove[];
  readonly standardPrice: number;
  /** remaining_qty_on_first_stack_move. */
  readonly qtyOnFirstMove: number;
  readonly lotValuated: boolean;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
}

/**
 * _get_fifo_value (product.py:632-669): the value of the next outgoing
 * quantity, consuming the FIFO stack bottom-up. Extra quantity beyond the
 * stack is extrapolated at the last move's unit value, or the standard price.
 */
export function getFifoValue(input: FifoValueInput): number {
  if (compareProductUnit(input.quantity, 0, input.digits) <= 0) {
    return input.quantity * input.standardPrice;
  }
  let fifoCost = 0;
  let quantity = input.quantity;
  let qtyOnFirstMove = input.qtyOnFirstMove;
  const stack = [...input.stack];
  let lastMove: FifoStackMove | undefined;
  while (quantity > 0 && stack.length) {
    const move = stack.shift();
    if (!move) break;
    lastMove = move;
    let inQty: number;
    let inValue: number;
    if (qtyOnFirstMove) {
      inQty = qtyOnFirstMove;
      inValue = move.fullQty ? (move.value * inQty) / move.fullQty : 0;
      qtyOnFirstMove = 0;
    } else {
      inQty = move.valuedQty;
      inValue = move.value;
      if (input.lotValuated) {
        inValue = move.fullQty ? (inValue * inQty) / move.fullQty : 0;
      }
    }
    if (inQty > quantity) {
      inValue = (inValue * quantity) / inQty;
      inQty = quantity;
    }
    fifoCost += inValue;
    quantity -= inQty;
  }
  if (quantity > 0) {
    fifoCost +=
      lastMove && lastMove.quantity
        ? quantity * (lastMove.value / lastMove.quantity)
        : quantity * input.standardPrice;
  }
  return fifoCost;
}

// Pure ports of the Odoo 20 stock_account product.value computes.
// Source: odoo-old/addons/stock_account/models/product_value.py (pinned 20.0).
//   _compute_current_value_details :60-70
//   _compute_adjustment            :82-89

/**
 * _compute_current_value_details (product_value.py:60-70): the unit price
 * shown next to a move is its value over its quantity; without a move or a
 * non-zero quantity there is no detail.
 */
export function computeProductValuePriceUnit(input: {
  readonly hasMove: boolean;
  readonly moveQuantity: number;
  readonly moveValue: number;
}): number | null {
  if (!input.hasMove || !input.moveQuantity) return null;
  return input.moveValue / input.moveQuantity;
}

export interface ProductValueAdjustmentInput {
  readonly hasMove: boolean;
  readonly oldValue: number;
  readonly newValue: number;
  readonly oldCost: number;
  readonly newCost: number;
  readonly quantity: number;
}

/**
 * _compute_adjustment (product_value.py:82-89): a move-backed row adjusts by
 * the value difference; a cost row adjusts by the unit-cost difference times
 * the quantity.
 */
export function computeProductValueAdjustment(input: ProductValueAdjustmentInput): number {
  if (input.hasMove) return input.newValue - input.oldValue;
  return (input.newCost - input.oldCost) * input.quantity;
}
