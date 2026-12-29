// Pure ports of project_sale_expense/models/account_analytic_line.py.
// Source: odoo-old commit 67611077d3ee. The super() calls, field declarations
// and recordset filtering stay with the caller.

export interface BillableTypeEntry {
  readonly sequence: number;
  readonly value: string;
  readonly label: string;
}

/** account.analytic.line.category selection_add (account_analytic_line.py:8). */
export const EXPENSE_CATEGORY_SELECTION: readonly (readonly [string, string])[] = [
  ['expense', 'Expense'],
];

/**
 * _get_billable_types (account_analytic_line.py:11-16): the two entries the
 * addon appends to the base selection. Sequence orders the report selection
 * (sale_project/models/account_analytic_line.py:_selection_billable_type).
 */
export const EXPENSE_BILLABLE_TYPES: readonly BillableTypeEntry[] = [
  { sequence: 60, value: '18_expense_revenues', label: 'Expenses (Revenue)' },
  { sequence: 170, value: '13_expense', label: 'Expenses (Costs)' },
];

/** Base revenue types of sale_project/models/account_analytic_line.py:3-10. */
export const BASE_REVENUE_BILLABLE_TYPES: readonly string[] = [
  '01_revenues_fixed',
  '10_service_revenues',
  '05_revenues_milestones',
  '07_revenues_manual',
  '19_materials',
  '11_other_revenues',
];

export const REVENUE_BILLABLE_TYPES_WITH_EXPENSES: readonly string[] = [
  ...BASE_REVENUE_BILLABLE_TYPES,
  '18_expense_revenues',
];

/** _get_billable_types: super() + the append, in declaration order. */
export function extendExpenseBillableTypes(
  baseTypes: readonly BillableTypeEntry[],
): BillableTypeEntry[] {
  return [...baseTypes, ...EXPENSE_BILLABLE_TYPES];
}

/** _selection_billable_type: sorted by sequence, then projected to [value, label]. */
export function selectExpenseBillableTypes(
  baseTypes: readonly BillableTypeEntry[],
): [string, string][] {
  return extendExpenseBillableTypes(baseTypes)
    .sort((left, right) => left.sequence - right.sequence)
    .map(({ value, label }) => [value, label]);
}

export interface ExpenseInvoiceTypeInput {
  /** account.analytic.line.category. */
  readonly category: string | null;
  /** sale.order.line.is_expense of so_line (null when there is no so_line). */
  readonly soLineIsExpense: boolean;
}

/**
 * _get_invoice_type (account_analytic_line.py:32-35): an expense line or a
 * line whose so_line is an expense is an expense revenue; otherwise the base
 * invoice type from super() is kept.
 */
export function getExpenseInvoiceType(
  line: ExpenseInvoiceTypeInput,
  baseInvoiceType: string | null,
): string | null {
  if (line.category === 'expense' || line.soLineIsExpense) {
    return '18_expense_revenues';
  }
  return baseInvoiceType;
}

/**
 * _set_billable_cost (account_analytic_line.py:23-27): an expense cost line
 * takes 13_expense; every other line keeps the base cost decision.
 * Base default from sale_project: '12_vendor_bill' for category 'vendor_bill',
 * '30_other_costs' otherwise.
 */
export function setExpenseBillableCost(
  category: string | null,
  baseCostType: string | null = category === 'vendor_bill' ? '12_vendor_bill' : '30_other_costs',
): string | null {
  if (category === 'expense') {
    return '13_expense';
  }
  return baseCostType;
}

/**
 * _compute_category_report (account_analytic_line.py:18-21) composed with the
 * base sale_project rule: expense revenues are revenues, all other billable
 * types follow the base revenue list.
 */
export function computeExpenseCategoryReport(
  billableType: string | null,
  baseRevenueTypes: readonly string[] = BASE_REVENUE_BILLABLE_TYPES,
): 'revenues' | 'costs' {
  return billableType !== null &&
    (billableType === '18_expense_revenues' || baseRevenueTypes.includes(billableType))
    ? 'revenues'
    : 'costs';
}
