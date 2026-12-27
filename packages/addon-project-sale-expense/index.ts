// Public entry point: pure ports of Odoo 20 project_sale_expense.
// Implementation lives in lib/ and is private (packages/README.md).
// Storage-backed behavior (models, views, assets, i18n) and ORM wiring stay
// with the caller; docs/diff/project_sale_expense.md maps every Odoo method.

export type { BillableTypeEntry, ExpenseInvoiceTypeInput } from './lib/analytic-line';
export {
  BASE_REVENUE_BILLABLE_TYPES,
  EXPENSE_BILLABLE_TYPES,
  EXPENSE_CATEGORY_SELECTION,
  REVENUE_BILLABLE_TYPES_WITH_EXPENSES,
  computeExpenseCategoryReport,
  extendExpenseBillableTypes,
  getExpenseInvoiceType,
  selectExpenseBillableTypes,
  setExpenseBillableCost,
} from './lib/analytic-line';

export type { ExpenseOrderMappingLine, SaleOrderMapping } from './lib/move-line';
export {
  applyExpenseAnalyticLineCategory,
  buildExpenseOrderMapping,
  determineExpenseSaleOrderMapping,
} from './lib/move-line';

export type {
  ExpenseAnalyticDistributionInput,
  ExpenseMoveDistributionInput,
  ExpenseMoveDistributionPlan,
} from './lib/hr-expense';
export { computeExpenseAnalyticDistribution, planExpenseMoveDistribution } from './lib/hr-expense';
