// Pure ports of stock.valuation.adjustment.lines.
// Source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (pinned 67611077d3ee):
//   _compute_name                   :368-373
//   _compute_final_cost             :374-377
//   _create_accounting_entries      :378-393
//   _prepare_account_move_line_values :394-400
//   _create_account_move_line       :401-422
// The account move creation, the product account lookup and the
// UserError raise stay in the caller.

/** The field defaults (:350-358): quantity, weight and volume default to 1. */
export const ADJUSTMENT_LINE_DEFAULTS = {
  quantity: 1.0,
  weight: 1.0,
  volume: 1.0,
} as const;

/**
 * `_compute_name` (:368-373): `'<cost line name> - '<product code or name>`.
 * A missing cost line gives an empty prefix; an empty product code falls back
 * to the product name.
 */
export function computeAdjustmentLineName(input: {
  readonly costLineName: string | null;
  readonly productCode: string | null;
  readonly productName: string | null;
}): string {
  const prefix = `${input.costLineName ?? ''} - `;
  return prefix + (input.productCode || input.productName || '');
}

/** `_compute_final_cost` (:374-377): former cost plus additional landed cost. */
export function computeFinalCost(formerCost: number, additionalLandedCost: number): number {
  return formerCost + additionalLandedCost;
}

/** The account move line values `_prepare_account_move_line_values` (:394-400) prepares. */
export interface AccountMoveLineValues {
  readonly name: string;
  readonly productId: bigint;
  readonly quantity: number;
  readonly accountId: bigint | null;
  readonly debit?: number;
  readonly credit?: number;
}

/** A one2many create command, as `_create_account_move_line` returns `(0, 0, vals)`. */
export type MoveLineCommand = readonly [command: 0, id: 0, values: AccountMoveLineValues];

/** `_prepare_account_move_line_values` (:394-400). */
export function prepareAccountMoveLineValues(input: {
  readonly name: string;
  readonly productId: bigint;
}): Pick<AccountMoveLineValues, 'name' | 'productId' | 'quantity'> {
  return { name: input.name, productId: input.productId, quantity: 0 };
}

export interface AccountMoveLinesInput {
  readonly name: string;
  readonly productId: bigint;
  readonly additionalLandedCost: number;
  readonly debitAccountId: bigint | null;
  readonly creditAccountId: bigint | null;
}

/**
 * `_create_account_move_line` (:401-422): two lines with the same base values,
 * one on each account. A positive amount debits the debit account and credits
 * the credit account; a negative amount reverses the entry.
 */
export function planAccountMoveLines(
  input: AccountMoveLinesInput,
): readonly [MoveLineCommand, MoveLineCommand] {
  const base = prepareAccountMoveLineValues(input);
  const debitLine: AccountMoveLineValues = {
    ...base,
    accountId: input.debitAccountId,
  };
  const creditLine: AccountMoveLineValues = {
    ...base,
    accountId: input.creditAccountId,
  };
  const diff = input.additionalLandedCost;
  if (diff > 0) {
    return [
      [0, 0, { ...debitLine, debit: diff }],
      [0, 0, { ...creditLine, credit: diff }],
    ];
  }
  return [
    [0, 0, { ...debitLine, credit: -diff }],
    [0, 0, { ...creditLine, debit: -diff }],
  ];
}

export interface AccountingEntriesInput {
  readonly name: string;
  readonly productId: bigint;
  readonly additionalLandedCost: number;
  /** self.cost_line_id.product_id.id; null when the cost line has no product. */
  readonly costProductId: bigint | null;
  /** product_id.product_tmpl_id.get_product_accounts()['stock_valuation'].id. */
  readonly stockValuationAccountId: bigint | null;
  /** self.cost_line_id.account_id.id. */
  readonly costLineAccountId: bigint | null;
  /** cost_product._get_product_accounts()['expense'].id. */
  readonly costProductExpenseAccountId: bigint | null;
}

export type AccountingEntriesPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'lines'; readonly commands: readonly MoveLineCommand[] }
  | { readonly kind: 'missing_expense_account'; readonly costProductId: bigint };

/**
 * `_create_accounting_entries` (:378-393): no cost product, no lines; the
 * stock valuation account is the debit account (possibly empty); the cost
 * line account, else the cost product expense account, is the credit
 * account; without a credit account Odoo raises a UserError. The raise is the
 * caller's, so the plan reports it instead.
 */
export function planAccountingEntries(input: AccountingEntriesInput): AccountingEntriesPlan {
  if (input.costProductId === null) return { kind: 'none' };
  const creditAccountId = input.costLineAccountId ?? input.costProductExpenseAccountId;
  if (creditAccountId === null) {
    return { kind: 'missing_expense_account', costProductId: input.costProductId };
  }
  return {
    kind: 'lines',
    commands: planAccountMoveLines({
      name: input.name,
      productId: input.productId,
      additionalLandedCost: input.additionalLandedCost,
      debitAccountId: input.stockValuationAccountId,
      creditAccountId,
    }),
  };
}
