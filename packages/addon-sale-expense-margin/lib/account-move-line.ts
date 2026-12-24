// Pure port of the Odoo 20 sale_expense_margin account.move.line extension
// (odoo-old/addons/sale_expense_margin/models/account_move_line.py:10-14).
// The super() call, recordset access and sale.order.line creation stay with
// the caller.

/**
 * _sale_prepare_sale_line_values (:10-14): a sale.order.line generated from an
 * expense keeps the expense id. `expenseId: null` is Odoo's empty `expense_id`
 * recordset (False), for which super's values are returned unchanged.
 * The port returns a new object and never mutates its input.
 */
export function prepareExpenseSaleLineValues<T extends object>(
  saleLineValues: T,
  expenseId: bigint | null,
): T | (T & { readonly expenseId: bigint }) {
  return expenseId === null ? { ...saleLineValues } : { ...saleLineValues, expenseId };
}
