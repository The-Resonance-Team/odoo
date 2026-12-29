// Pure port of stock.landed.cost.get_valuation_lines.
// Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee): get_valuation_lines at lines 164-239.
// The move gathering, `move._get_value()`, the UoM conversion and the
// creation of the adjustment lines stay in the caller.

import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import type { SplitMethod } from './split-method';

/** One targeted stock move as get_valuation_lines reads it (:170-182). */
export interface ValuationMoveInput {
  readonly moveId: bigint;
  readonly productId: bigint;
  /** move.state. */
  readonly state: string;
  /** move.quantity, in the move UoM; only its zero check is used (:172). */
  readonly moveQuantity: number;
  /** move.quantity converted to the product UoM (the caller converts). */
  readonly quantity: number;
  /** move._get_value(). */
  readonly formerCost: number;
  /** product.weight. */
  readonly productWeight: number;
  /** product.volume. */
  readonly productVolume: number;
}

/** One entry of the `move_values` list (:176-182). */
export interface ValuationMoveValue {
  readonly productId: bigint;
  readonly moveId: bigint;
  readonly quantity: number;
  readonly formerCost: number;
  readonly weight: number;
  readonly volume: number;
}

/** One cost line as the allocation reads it (stock.landed.cost.lines). */
export interface ValuationCostLine {
  readonly id: bigint;
  /** price_unit. */
  readonly priceUnit: number;
  readonly splitMethod: SplitMethod;
  /** apply_on_product_ids; an empty list applies to every move. */
  readonly applyOnProductIds: readonly bigint[];
}

/** One stock.valuation.adjustment.lines value (:213-219). */
export interface ValuationLine extends ValuationMoveValue {
  readonly costId: bigint;
  readonly costLineId: bigint;
  readonly additionalLandedCost: number;
}

export interface ValuationLinesInput {
  /** stock.landed.cost id. */
  readonly costId: bigint;
  readonly costLines: readonly ValuationCostLine[];
  readonly moveValues: readonly ValuationMoveValue[];
  /** The company currency rounding (res.currency.rounding). */
  readonly currencyRounding: number;
}

/**
 * The move values of :170-182: a cancelled move or a move without quantity is
 * skipped, and weight and volume are the product's per-unit values times the
 * quantity in the product UoM.
 */
export function buildValuationMoveValues(
  moves: readonly ValuationMoveInput[],
): ValuationMoveValue[] {
  const moveValues: ValuationMoveValue[] = [];
  for (const move of moves) {
    if (move.state === 'cancel' || !move.moveQuantity) continue;
    moveValues.push({
      productId: move.productId,
      moveId: move.moveId,
      quantity: move.quantity,
      formerCost: move.formerCost,
      weight: move.productWeight * move.quantity,
      volume: move.productVolume * move.quantity,
    });
  }
  return moveValues;
}

/**
 * `get_valuation_lines` (:164-239): for each cost line, allocate its price
 * over the targeted moves that pass the "Apply On" filter, using its split
 * method; each share is rounded to the currency, and the rounding difference
 * between the price and the allocated sum is given to the last share of that
 * cost line (:230-233).
 *
 * The totals (:187-197) are accumulated over the filtered moves only. The
 * by-current-cost denominator sums the *rounded* former costs (:193) while
 * each share multiplies the *unrounded* former cost (:226-227), exactly like
 * the source. A split method whose total is zero falls through to the
 * equal split (:228-229).
 */
export function computeValuationLines(input: ValuationLinesInput): ValuationLine[] {
  const { moveValues, currencyRounding } = input;
  if (!moveValues.length) return [];

  const valuationLines: ValuationLine[] = [];
  for (const costLine of input.costLines) {
    const applyOn = new Set(costLine.applyOnProductIds);
    const appliesTo = (move: ValuationMoveValue): boolean =>
      !applyOn.size || applyOn.has(move.productId);

    let totalQty = 0;
    let totalWeight = 0;
    let totalVolume = 0;
    let totalCost = 0;
    let totalLine = 0;
    for (const move of moveValues) {
      if (!appliesTo(move)) continue;
      totalQty += move.quantity;
      totalWeight += move.weight;
      totalVolume += move.volume;
      totalCost += roundCurrency(move.formerCost, currencyRounding);
      totalLine += 1;
    }
    if (!totalLine) continue;

    const lineValues: ValuationLine[] = [];
    let allocatedCost = 0;
    for (const move of moveValues) {
      if (!appliesTo(move)) continue;
      let additionalCost = 0;
      if (costLine.splitMethod === 'by_quantity' && totalQty) {
        const unitCost = costLine.priceUnit / totalQty;
        additionalCost = move.quantity * unitCost;
      } else if (costLine.splitMethod === 'by_weight' && totalWeight) {
        const unitCost = costLine.priceUnit / totalWeight;
        additionalCost = move.weight * unitCost;
      } else if (costLine.splitMethod === 'by_volume' && totalVolume) {
        const unitCost = costLine.priceUnit / totalVolume;
        additionalCost = move.volume * unitCost;
      } else if (costLine.splitMethod === 'equal') {
        additionalCost = costLine.priceUnit / totalLine;
      } else if (costLine.splitMethod === 'by_current_cost_price' && totalCost) {
        const unitCost = costLine.priceUnit / totalCost;
        additionalCost = move.formerCost * unitCost;
      } else {
        additionalCost = costLine.priceUnit / totalLine;
      }

      additionalCost = roundCurrency(additionalCost, currencyRounding);
      allocatedCost += additionalCost;
      lineValues.push({
        ...move,
        costId: input.costId,
        costLineId: costLine.id,
        additionalLandedCost: additionalCost,
      });
    }

    const roundingDiff = roundCurrency(costLine.priceUnit - allocatedCost, currencyRounding);
    if (!isCurrencyZero(roundingDiff, currencyRounding)) {
      const last = lineValues[lineValues.length - 1];
      lineValues[lineValues.length - 1] = {
        ...last,
        additionalLandedCost: last.additionalLandedCost + roundingDiff,
      };
    }
    valuationLines.push(...lineValues);
  }
  return valuationLines;
}
