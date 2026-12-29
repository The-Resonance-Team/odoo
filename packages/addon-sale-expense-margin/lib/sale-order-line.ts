// Pure port of the Odoo 20 sale_expense_margin sale.order.line extension
// (odoo-old/addons/sale_expense_margin/models/sale_order_line.py:9-19):
//   @api.depends('is_expense')
//   expense_lines = self.filtered('expense_id')
//   product_cost = expense.untaxed_amount_currency / (expense.quantity or 1.0)
//   line.purchase_price = line._convert_to_sol_currency(product_cost, expense.currency_id)
//   return super(SaleOrderLine, self - expense_lines)._compute_purchase_price()
//
// Currency conversion, the super compute and ORM writes stay with the caller.

export interface ExpensePurchasePriceInput {
  /** `hr.expense.untaxed_amount_currency`. */
  readonly untaxedAmountCurrency: number;
  /** `hr.expense.quantity`; a falsy value (0 or null) becomes 1.0 in Python. */
  readonly quantity: number | null;
  /** `hr.expense.currency_id`; null is Odoo False. */
  readonly currencyId: bigint | null;
}

/**
 * The `expense.untaxed_amount_currency / (expense.quantity or 1.0)` division
 * (:16). Python truthiness of a float is kept: only 0/-0/null is falsy, so
 * NaN propagates instead of being replaced by 1.0.
 */
export function computeExpenseUnitCost(expense: ExpensePurchasePriceInput): number {
  const quantity = expense.quantity !== null && expense.quantity !== 0 ? expense.quantity : 1.0;
  return expense.untaxedAmountCurrency / quantity;
}

export interface ExpensePurchasePriceOptions {
  /**
   * `line._convert_to_sol_currency(amount, expense.currency_id)` (:17).
   * Identity when omitted or null: the expense currency already equals the
   * sale order line currency.
   */
  readonly convertToSolCurrency?: ((amount: number, currencyId: bigint | null) => number) | null;
}

/** The unit cost computed for an expense-backed sale.order.line (:15-17). */
export function computeExpensePurchasePrice(
  expense: ExpensePurchasePriceInput,
  options: ExpensePurchasePriceOptions = {},
): number {
  const productCost = computeExpenseUnitCost(expense);
  return options.convertToSolCurrency
    ? options.convertToSolCurrency(productCost, expense.currencyId)
    : productCost;
}

export interface ExpenseLinePartition<T> {
  /** `self.filtered('expense_id')`. */
  readonly expenseLines: readonly T[];
  /** `self - expense_lines`, whose purchase price super computes. */
  readonly otherLines: readonly T[];
}

/**
 * Split the compute's lines (:13, :19) by `expense_id`, preserving order.
 * `expenseId: null` is Odoo's empty recordset (False); any id is truthy.
 */
export function partitionExpenseLines<T extends { readonly expenseId: bigint | null }>(
  lines: readonly T[],
): ExpenseLinePartition<T> {
  const expenseLines: T[] = [];
  const otherLines: T[] = [];
  for (const line of lines) {
    (line.expenseId === null ? otherLines : expenseLines).push(line);
  }
  return { expenseLines, otherLines };
}
