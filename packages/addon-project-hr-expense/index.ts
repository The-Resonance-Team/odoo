// Public entry point: pure ports of Odoo 20 project_hr_expense.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, views, demo data, the action lookup and the translated label are
// not ported; docs/diff/project_hr_expense.md maps every method to ported or
// out of scope.

export type {
  Distribution,
  ProjectCreateValues,
  ProjectDistributionResult,
  ProjectDistributionValues,
} from './lib/analytic-distribution';
export {
  applyProjectDistributionOnCreate,
  computeProjectAnalyticDistribution,
} from './lib/analytic-distribution';

export type {
  ActionView,
  ExpenseAction,
  ExpenseActionInput,
  ExpenseActionValues,
  ProjectExpensesActionInput,
} from './lib/expense-action';
export {
  buildExpenseAction,
  buildProjectExpenseDomain,
  buildProjectExpensesAction,
  EXPENSE_ACTION_FORM_VIEW,
  EXPENSE_ACTION_VIEWS,
} from './lib/expense-action';

export { getProjectCompanyPaidMoveCreationContext } from './lib/move-context';
