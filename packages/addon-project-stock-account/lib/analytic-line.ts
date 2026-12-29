// Pure port of Odoo 20 project_stock_account account.analytic.line extension.
// Source: odoo-old/addons/project_stock_account/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   category selection_add :6-8
// The field storage stays in the caller; only the added selection entry is
// ported.

/** One entry of an Odoo selection field: the stored value and its label. */
export interface SelectionEntry {
  readonly value: string;
  readonly label: string;
}

/** The category the analytic line of a picking gets (stock_move.py:24). */
export const PICKING_ENTRY_CATEGORY = 'picking_entry';

/** `selection_add=[('picking_entry', 'Inventory Transfer')]` (:7). */
export const ANALYTIC_LINE_CATEGORY_ADDITIONS: readonly SelectionEntry[] = [
  { value: PICKING_ENTRY_CATEGORY, label: 'Inventory Transfer' },
];

/**
 * The extended `category` selection (:6-8): Odoo appends the added values to
 * the base selection, keeping the order of the base entries. A fresh array is
 * returned so a caller cannot mutate shared state.
 */
export function extendAnalyticLineCategorySelection(
  baseSelection: readonly SelectionEntry[],
): SelectionEntry[] {
  return [...baseSelection, ...ANALYTIC_LINE_CATEGORY_ADDITIONS];
}
