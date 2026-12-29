// Pure decisions from stock.landed.cost.compute_landed_cost and
// button_validate. Source:
// odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py (pinned
// 67611077d3ee):
//   button_validate     :113-163
//   compute_landed_cost :240-252
// The unlink, the adjustment line create, the account move create/post and
// the stock move _set_value stay in the caller.

/** `compute_landed_cost` (:240-252): a cost without cost lines or without targeted moves is skipped. */
export function shouldComputeLandedCost(input: {
  readonly costLineCount: number;
  readonly targetedMoveCount: number;
}): boolean {
  return input.costLineCount > 0 && input.targetedMoveCount > 0;
}

/** `button_validate` (:115-117): only costs without adjustment lines are computed first. */
export function selectCostsWithoutAdjustmentLines<
  T extends { readonly valuationLineCount: number },
>(costs: readonly T[]): T[] {
  return costs.filter((cost) => !cost.valuationLineCount);
}

/**
 * `button_validate` (:129-133): an adjustment line on a stock move whose
 * product is valued in real time creates accounting entries; a manually or
 * periodically valued product is ignored.
 */
export function shouldCreateAccountingEntries(line: {
  readonly moveId: bigint | null;
  readonly productValuation: string;
}): boolean {
  return line.moveId !== null && line.productValuation === 'real_time';
}

/** `button_validate` (:143-146): the landed cost gets an account move only when a line was prepared. */
export function shouldCreateLandedCostAccountMove(accountMoveLineCount: number): boolean {
  return accountMoveLineCount > 0;
}

/** `button_validate` (:158-160): the moves of the adjustment lines are revalued, deduplicated. */
export function selectRevaluedMoveIds(moveIds: readonly (bigint | null)[]): bigint[] {
  const result: bigint[] = [];
  const seen = new Set<bigint>();
  for (const moveId of moveIds) {
    if (moveId === null || seen.has(moveId)) continue;
    seen.add(moveId);
    result.push(moveId);
  }
  return result;
}

export interface CostValidationPlan {
  readonly state: 'done';
  readonly createAccountMove: boolean;
  readonly postAccountMove: boolean;
  readonly revalueMoveIds: readonly bigint[];
}

/**
 * The write plan of `button_validate` (:143-160) once the account move lines
 * are built: state done, an account move created and posted when there are
 * lines, and the adjustment lines' moves revalued.
 */
export function planCostValidation(input: {
  readonly accountMoveLineCount: number;
  readonly adjustmentMoveIds: readonly (bigint | null)[];
}): CostValidationPlan {
  const createAccountMove = shouldCreateLandedCostAccountMove(input.accountMoveLineCount);
  return {
    state: 'done',
    createAccountMove,
    postAccountMove: createAccountMove,
    revalueMoveIds: selectRevaluedMoveIds(input.adjustmentMoveIds),
  };
}
