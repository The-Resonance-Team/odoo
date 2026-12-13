// Pure ports of the Odoo 20 stock_account valuation computes.
//
// Odoo 20 has no stock.valuation.layer model: the valuation layers live on
// stock.move.value and the product.value history (see
// docs/diff/stock-account-valuation-layers.md). The computes below are the
// successors of that model's value/quantity bookkeeping.
//
// Source: odoo-old/addons/stock_account (pinned 20.0 checkout).
//   product.py _run_avco              :378-514
//   product.py _compute_value         :99-186
//   stock_move.py _compute_remaining_value :164-175
//   stock_quant.py _compute_value     :48-65

/** Running per-product (or per-lot) valuation state used by _run_avco. */
export interface AvcoState {
  readonly quantity: number;
  readonly value: number;
  readonly averageCost: number;
}

/**
 * One valued move as _run_avco sees it: the direction flags and the valued
 * quantities (`_get_valued_qty`), plus the lot-scoped quantities when the
 * product is lot-valuated.
 */
export interface AvcoLotMove {
  readonly isIn: boolean;
  readonly isOut: boolean;
  /** move._get_valued_qty() for an incoming move. */
  readonly inQuantity?: number;
  /** move.value for an incoming move. */
  readonly inValue?: number;
  /** move._get_valued_qty(lot) when valuing a single lot; defaults to inQuantity. */
  readonly inLotQuantity?: number;
  /** move._get_valued_qty() for an outgoing move. */
  readonly outQuantity?: number;
  /** move._get_valued_qty(lot) when valuing a single lot; defaults to outQuantity. */
  readonly outLotQuantity?: number;
}

/**
 * The in/out branch of _run_avco (product.py:483-521) for one move.
 *
 * An incoming move after a positive stock adds its value and recomputes the
 * average; after zero or negative stock the average restarts from the
 * incoming unit cost (the vacuum fill). An outgoing move leaves the average
 * untouched and removes `outQuantity * averageCost` from the value.
 */
export function applyAvcoMove(state: AvcoState, move: AvcoLotMove): AvcoState {
  let quantity = state.quantity;
  let value = state.value;
  let averageCost = state.averageCost;

  if (move.isIn) {
    const fullInQuantity = move.inQuantity ?? 0;
    const fullInValue = move.inValue ?? 0;
    let inQuantity = fullInQuantity;
    let inValue = fullInValue;
    if (move.inLotQuantity !== undefined) {
      inValue = fullInQuantity ? (fullInValue * move.inLotQuantity) / fullInQuantity : 0;
      inQuantity = move.inLotQuantity;
    }
    const previousQuantity = quantity;
    quantity += inQuantity;
    if (previousQuantity > 0) {
      value += inValue;
      averageCost = value / quantity;
    } else {
      averageCost = inQuantity ? inValue / inQuantity : averageCost;
      value = averageCost * quantity;
    }
  }

  if (move.isOut) {
    const fullOutQuantity = move.outQuantity ?? 0;
    let outQuantity = fullOutQuantity;
    let outValue = fullOutQuantity * averageCost;
    if (move.outLotQuantity !== undefined) {
      outValue = fullOutQuantity ? (outValue * move.outLotQuantity) / fullOutQuantity : 0;
      outQuantity = move.outLotQuantity;
    }
    value -= outValue;
    quantity -= outQuantity;
  }

  return { quantity, value, averageCost };
}

/** Fold applyAvcoMove over a chronological list of moves. */
export function runAvco(
  moves: readonly AvcoLotMove[],
  opening: AvcoState = { quantity: 0, value: 0, averageCost: 0 },
): AvcoState {
  let state = opening;
  for (const move of moves) {
    state = applyAvcoMove(state, move);
  }
  return state;
}

export interface ProductAverageCostInput {
  /** product.total_value after the cost-method run. */
  readonly totalValue: number;
  /** qty_available in the valuation context. */
  readonly qtyAvailable: number;
  readonly standardPrice: number;
}

/**
 * The avg_cost line of _compute_value (product.py:170-176): average cost is
 * total value over on-hand quantity, falling back to the standard price.
 */
export function computeProductAverageCost(input: ProductAverageCostInput): number {
  return input.qtyAvailable ? input.totalValue / input.qtyAvailable : input.standardPrice;
}

/**
 * The warehouse ratio of _compute_value (product.py:124-128, 165-168): when
 * the valuation context narrows the on-hand quantity to a warehouse, the
 * total value is scaled by warehouse quantity over whole-company quantity.
 */
export function applyWarehouseRatio(input: {
  readonly totalValue: number;
  readonly qtyAvailable: number;
  readonly wholeCompanyQtyAvailable: number;
}): number {
  if (!input.wholeCompanyQtyAvailable) return input.totalValue;
  return (input.totalValue * input.qtyAvailable) / input.wholeCompanyQtyAvailable;
}

/**
 * stock.quant._compute_value (stock_quant.py:48-65): a quant's share of the
 * product or lot total value, proportional to its quantity. Odoo leaves the
 * value at zero when the total quantity is zero.
 */
export function computeQuantValueShare(input: {
  readonly quantity: number;
  readonly totalValue: number;
  readonly totalQuantity: number;
}): number {
  if (!input.totalQuantity) return 0;
  return (input.quantity * input.totalValue) / input.totalQuantity;
}
