// Pure ports of Odoo 20 mrp.production adjustments in mrp_account.
// Source: odoo-old/addons/mrp_account/models/mrp_production.py.
// The ORM writes, journal-entry creation and analytic-line updates stay in
// the caller; these functions return the computed values and plans.

import { floatIsZero, floatRound } from '@odoo/addon-uom';

import type { MoveState } from '@odoo/addon-stock';
import type { CostMethod, ValuationMode } from '@odoo/addon-stock-account';

/** _compute_show_valuation (mrp_production.py:20-22). */
export function computeShowValuation(finishedMoveStates: readonly MoveState[]): boolean {
  return finishedMoveStates.some((state) => state === 'done');
}

/** _compute_wip_move_count (mrp_production.py:24-27): len(wip_move_ids). */
export function computeWipMoveCount(wipMoveIds: readonly bigint[]): number {
  return wipMoveIds.length;
}

export interface ExtraCostOnCreateInput {
  readonly bomId: bigint | null;
  /** mrp.bom.extra_cost. */
  readonly bomExtraCost: number;
}

/**
 * create (mrp_production.py:29-35): a manufacturing order created from a BoM
 * copies its extra unit cost. null means the value is left at its default.
 */
export function computeExtraCostOnCreate(input: ExtraCostOnCreateInput): number | null {
  return input.bomId === null ? null : input.bomExtraCost;
}

export interface DateFinishedProduction {
  readonly state: string;
  readonly dateFinished: Date | null;
  /** Any raw/finished move has an account move. */
  readonly hasStockMoveAccountMove: boolean;
  /** Any workorder time entry has an account move line. */
  readonly hasWorkorderTimeAccountMoveLine: boolean;
}

export interface DateFinishedChangeInput {
  readonly changesDateFinished: boolean;
  /** Odoo skips the check when 'state' is written too. */
  readonly changesState: boolean;
  readonly newDateFinished: Date;
  readonly productions: readonly DateFinishedProduction[];
}

function sameInstant(left: Date | null, right: Date | null): boolean {
  if (left === null || right === null) return left === right;
  return left.getTime() === right.getTime();
}

/**
 * write (mrp_production.py:37-43): changing a done production's finish date
 * is refused when its moves or workorder time entries already have journal
 * entries. Odoo raises UserError; this port returns the decision.
 */
export function canChangeDateFinished(input: DateFinishedChangeInput): boolean {
  if (!input.changesDateFinished || input.changesState) return true;
  return !input.productions.some(
    (production) =>
      production.state === 'done' &&
      !sameInstant(production.dateFinished, input.newDateFinished) &&
      (production.hasStockMoveAccountMove || production.hasWorkorderTimeAccountMoveLine),
  );
}

export interface CalPriceFinishedMove {
  readonly costMethod: CostMethod;
  readonly standardPrice: number;
  /** move.quantity converted to the product UoM. */
  readonly quantity: number;
}

export interface CalPriceByproductMove {
  readonly costShare: number;
  readonly costMethod: CostMethod;
  readonly standardPrice: number;
  /** move.quantity converted to the product UoM. */
  readonly quantity: number;
}

export interface CalPriceInput {
  /** abs(sum(consumed_moves.mapped('value'))). */
  readonly consumedMovesValue: number;
  /** sum(workorder._cal_cost()). */
  readonly workCenterCost: number;
  /** production.extra_cost, per manufactured unit. */
  readonly extraCost: number;
  /** Finished moves of the production product, already filtered done/cancel and zero quantity. */
  readonly finishedMoves: readonly CalPriceFinishedMove[];
  /** Byproduct moves, already filtered done/cancel and zero quantity. */
  readonly byproductMoves: readonly CalPriceByproductMove[];
}

export interface CalPriceResult {
  /** null when there is no finished move to price. */
  readonly finishedPriceUnit: number | null;
  /** One price unit per byproduct move; null means Odoo leaves the field untouched. */
  readonly byproductPriceUnits: readonly (number | null)[];
}

/**
 * _cal_price (mrp_production.py:91-127): the finished move price is the
 * consumed value plus workcenter cost plus extra cost, minus the byproduct
 * cost shares; FIFO/AVCO byproducts take their share of the total cost and
 * standard ones their own standard price. All finished moves share the
 * production product, so the first move's cost method and price are used.
 */
export function computeCalPrice(input: CalPriceInput): CalPriceResult {
  if (input.finishedMoves.length === 0) {
    return { finishedPriceUnit: null, byproductPriceUnits: [] };
  }
  const quantity = input.finishedMoves.reduce((sum, move) => sum + move.quantity, 0);
  const totalCost = input.consumedMovesValue + input.workCenterCost + input.extraCost * quantity;
  let byproductCostShare = 0;
  const byproductPriceUnits = input.byproductMoves.map((byproduct) => {
    byproductCostShare += byproduct.costShare;
    if (byproduct.costMethod === 'fifo' || byproduct.costMethod === 'average') {
      if (floatIsZero(byproduct.costShare, { precisionDigits: 2 })) return null;
      return byproduct.quantity ? (totalCost * byproduct.costShare) / 100 / byproduct.quantity : 0;
    }
    return byproduct.standardPrice;
  });
  const finished = input.finishedMoves[0];
  if (finished.costMethod !== 'fifo' && finished.costMethod !== 'average') {
    return { finishedPriceUnit: finished.standardPrice, byproductPriceUnits };
  }
  if (quantity === 0) throw new Error('division by zero: finished move quantity is zero');
  const share = floatRound(1 - byproductCostShare / 100, { precisionRounding: 0.0001 });
  return { finishedPriceUnit: (totalCost * share) / quantity, byproductPriceUnits };
}

export interface LabourWorkorder {
  /** workcenter.expense_account_id, or null. */
  readonly expenseAccountId: bigint | null;
  /** workorder._cal_cost(). */
  readonly cost: number;
}

export interface LabourPostingInput {
  readonly productValuation: ValuationMode;
  /** product.property_stock_production.valuation_account_id, or null. */
  readonly productionLocationValuationAccountId: bigint | null;
  readonly hasWorkorderTimeAccountMoveLine: boolean;
  /** product_tmpl_id.get_product_accounts()['expense'], or null. */
  readonly productExpenseAccountId: bigint | null;
  readonly workorders: readonly LabourWorkorder[];
  /** company.currency_id.rounding. */
  readonly currencyRounding: number;
}

export interface LabourPostingLine {
  readonly accountId: bigint | null;
  /** Odoo writes the line with balance -amount. */
  readonly amount: number;
}

export interface LabourPostingPlan {
  readonly shouldPost: boolean;
  /** Sum of the rounded labour amounts. */
  readonly workcenterCost: number;
  /** labour_amounts after the valuation account adjustment, in insertion order. */
  readonly lines: readonly LabourPostingLine[];
}

/**
 * _post_labour (mrp_production.py:134-172): only a real-time product whose
 * production location has a valuation account posts labour, and only once.
 * Each workorder cost is rounded at the company currency precision and
 * grouped by expense account; the production valuation account is credited
 * with the total. Odoo maps the lines before the last one back to
 * workorders, so the insertion order is preserved here as well.
 */
export function planLabourPosting(input: LabourPostingInput): LabourPostingPlan {
  if (
    input.productValuation !== 'real_time' ||
    input.productionLocationValuationAccountId === null ||
    input.hasWorkorderTimeAccountMoveLine
  ) {
    return { shouldPost: false, workcenterCost: 0, lines: [] };
  }
  const amounts = new Map<bigint | null, number>();
  for (const workorder of input.workorders) {
    const accountId = workorder.expenseAccountId ?? input.productExpenseAccountId;
    const rounded = floatRound(workorder.cost, { precisionRounding: input.currencyRounding });
    amounts.set(accountId, (amounts.get(accountId) ?? 0) + rounded);
  }
  const workcenterCost = [...amounts.values()].reduce((sum, amount) => sum + amount, 0);
  if (floatIsZero(workcenterCost, { precisionRounding: input.currencyRounding })) {
    return { shouldPost: false, workcenterCost, lines: [] };
  }
  const valuationAccountId = input.productionLocationValuationAccountId;
  amounts.set(valuationAccountId, (amounts.get(valuationAccountId) ?? 0) - workcenterCost);
  return {
    shouldPost: true,
    workcenterCost,
    lines: [...amounts].map(([accountId, amount]) => ({ accountId, amount })),
  };
}
