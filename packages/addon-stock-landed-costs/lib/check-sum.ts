// Pure port of stock.landed.cost._check_sum.
// Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee): _check_sum at lines 279-294.
// The UserError raise stays in the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';

/** One valuation adjustment line, reduced to the fields the check reads. */
export interface AdjustmentAmount {
  readonly costLineId: bigint;
  /** additional_landed_cost. */
  readonly additionalLandedCost: number;
}

export interface CheckSumInput {
  /** stock.landed.cost.amount_total: the sum of the cost line price units. */
  readonly amountTotal: number;
  readonly adjustmentLines: readonly AdjustmentAmount[];
  /** stock.landed.cost.lines ids to price_unit. */
  readonly costLinePriceUnits: ReadonlyMap<bigint, number>;
  /** The company currency rounding. */
  readonly currencyRounding: number;
}

/**
 * `_check_sum` (:279-294): the adjustment lines must sum to the cost total,
 * and each cost line's adjustment lines must sum to its price unit. A cost
 * line with no adjustment line is not checked against its price (:290-293
 * only iterates the lines present in the mapping). Comparisons use the
 * currency's `is_zero`, so they are rounding-tolerant.
 */
export function checkAdjustmentSum(input: CheckSumInput): boolean {
  const totalAmount = input.adjustmentLines.reduce(
    (total, line) => total + line.additionalLandedCost,
    0,
  );
  if (!isCurrencyZero(totalAmount - input.amountTotal, input.currencyRounding)) {
    return false;
  }

  const valToCostLines = new Map<bigint, number>();
  for (const line of input.adjustmentLines) {
    valToCostLines.set(
      line.costLineId,
      (valToCostLines.get(line.costLineId) ?? 0) + line.additionalLandedCost,
    );
  }
  for (const [costLineId, valAmount] of valToCostLines) {
    const priceUnit = input.costLinePriceUnits.get(costLineId) ?? 0;
    if (!isCurrencyZero(priceUnit - valAmount, input.currencyRounding)) return false;
  }
  return true;
}
