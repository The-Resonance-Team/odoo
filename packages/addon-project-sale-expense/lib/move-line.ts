// Pure ports of project_sale_expense/models/account_move_line.py and its
// pure _get_so_mapping_from_expense callee (sale_expense/models/account_move_line.py).
// Source: odoo-old commit 67611077d3ee.

export type SaleOrderMapping = Record<string, bigint | null>;

export interface ExpenseOrderMappingLine {
  readonly id: bigint;
  /** expense_id; null when the move line does not come from an expense. */
  readonly expenseId: bigint | null;
  /** expense_id.sale_order_id; null when the expense has no sales order. */
  readonly saleOrderId: bigint | null;
}

/**
 * _get_so_mapping_from_expense (sale_expense/models/account_move_line.py:22-26):
 * move lines linked to an expense map to their expense's sale order (or None).
 */
export function buildExpenseOrderMapping(
  lines: readonly ExpenseOrderMappingLine[],
): SaleOrderMapping {
  const mapping: SaleOrderMapping = {};
  for (const line of lines) {
    if (line.expenseId !== null) {
      mapping[String(line.id)] = line.saleOrderId;
    }
  }
  return mapping;
}

/**
 * _sale_determine_order (account_move_line.py:9-17): project matches first,
 * then expense matches override them. Unlike sale_project/sale_expense, this
 * override does not call super(), so the invoice mapping is not part of it.
 */
export function determineExpenseSaleOrderMapping(
  projectMapping: SaleOrderMapping,
  expenseMapping: SaleOrderMapping,
): SaleOrderMapping {
  return { ...projectMapping, ...expenseMapping };
}

/**
 * _prepare_analytic_distribution_line (account_move_line.py:19-23): the
 * analytic line generated for a move line from an expense has category
 * 'expense'; the base values come from super().
 */
export function applyExpenseAnalyticLineCategory<T extends object>(
  values: T,
  hasExpense: boolean,
): T & { readonly category?: string } {
  return hasExpense ? { ...values, category: 'expense' } : { ...values };
}
