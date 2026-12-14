// Pure ports of Odoo 20 product cost methods.
// Sources: odoo-old/addons/stock_account/models/product.py
//   ProductProduct._change_standard_price   :208-240
//   ProductProduct._run_avco                :378-514
//   ProductProduct._update_standard_price   :732-773
//
// The functions take plain values: no recordset, ORM cache, database or
// access. The move search, product.value history and account moves stay
// callers' work.

import { compareProductUnit } from '@odoo/addon-uom';

import type { CostMethod } from './types';
import { applyAvcoMove, type AvcoState } from './valuation';

export interface AvcoMove {
  readonly isIn: boolean;
  readonly isOut: boolean;
  /** _get_valued_qty() (the lot quantity when valuing a lot). */
  readonly valuedQty: number;
  /** move.value. */
  readonly value: number;
}

export interface AvcoOpening {
  /** Quantity before the first move (from product.value or zero). */
  readonly quantity: number;
  /** Average cost before the first move (from product.value or standard price). */
  readonly averageCost: number;
  /** Value before the first move. */
  readonly value: number;
}

export interface AvcoStep {
  readonly quantity: number;
  readonly averageCost: number;
  readonly value: number;
}

export interface AvcoReplay {
  readonly steps: readonly AvcoStep[];
  readonly quantity: number;
  readonly averageCost: number;
  readonly value: number;
}

/**
 * _run_avco (product.py:378-514) replayed step by step: each move goes through
 * the canonical applyAvcoMove (./valuation), and the running state is recorded.
 * The correction replay and the product.value writes are not reproduced here.
 */
export function replayAverageCost(opening: AvcoOpening, moves: readonly AvcoMove[]): AvcoReplay {
  let state: AvcoState = opening;
  const steps: AvcoStep[] = [];
  for (const move of moves) {
    state = applyAvcoMove(state, {
      isIn: move.isIn,
      isOut: move.isOut,
      inQuantity: move.valuedQty,
      inValue: move.value,
      outQuantity: move.valuedQty,
    });
    steps.push(state);
  }
  return { steps, ...state };
}

export interface StandardPriceUpdateInput {
  readonly costMethod: CostMethod;
  readonly qtyAvailable: number;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
  readonly totalValue: number;
  /** product._get_last_in()._get_price_unit(), when a last incoming move exists. */
  readonly lastInPrice?: number;
  /** _run_avco(force_recompute=True) average cost for this product. */
  readonly avcoAverageCost?: number;
}

/**
 * _update_standard_price (product.py:732-773): standard products keep their
 * price; FIFO products take the total value per available quantity, or the
 * last incoming price when out of stock; AVCO products take the replayed
 * average cost. Undefined means no write.
 */
export function computeStandardPriceUpdate(input: StandardPriceUpdateInput): number | undefined {
  if (input.costMethod === 'standard') return undefined;
  if (input.costMethod === 'fifo') {
    if (compareProductUnit(input.qtyAvailable, 0, input.digits) > 0) {
      return input.totalValue / input.qtyAvailable;
    }
    return input.lastInPrice || undefined;
  }
  return input.avcoAverageCost;
}

export interface LotStandardPriceInput {
  readonly lotValuated: boolean;
  readonly costMethod: CostMethod;
  /** product.with_context(allowed_company_ids=...).avg_cost. */
  readonly avgCost: number;
}

/**
 * _update_standard_price (product.py:732-760), lot branch: a lot-valuated
 * product on a non-standard method takes its average cost. Undefined means
 * no write.
 */
export function computeLotStandardPrice(input: LotStandardPriceInput): number | undefined {
  if (input.lotValuated && input.costMethod !== 'standard') return input.avgCost;
  return undefined;
}

export interface StandardPriceChangeInput {
  readonly isStorable: boolean;
  readonly costMethod: CostMethod;
  /** The standard price before the write; undefined when unknown. */
  readonly oldPrice?: number;
  readonly newPrice: number;
  /** product.with_context(to_date=date).qty_available. */
  readonly quantity: number;
}

export interface StandardPriceChange {
  readonly quantity: number;
  readonly oldCost?: number;
  readonly newCost: number;
  readonly oldValue: number;
  readonly newValue: number;
  readonly value: number;
}

/**
 * _change_standard_price (product.py:208-240): a cost update creates one
 * product.value row per storable product that is not FIFO and whose price
 * actually changed. The row records the old and new total values at the
 * current quantity.
 */
export function computeStandardPriceChange(
  input: StandardPriceChangeInput,
): StandardPriceChange | null {
  if (!input.isStorable || input.costMethod === 'fifo') return null;
  if (input.oldPrice !== undefined && input.newPrice === input.oldPrice) return null;
  return {
    quantity: input.quantity,
    oldCost: input.oldPrice,
    newCost: input.newPrice,
    oldValue: (input.oldPrice ?? 0) * input.quantity,
    newValue: input.newPrice * input.quantity,
    value: input.newPrice,
  };
}
