import { describe, expect, test } from 'bun:test';

import { computeExpenseAnalyticDistribution, planExpenseMoveDistribution } from '../index';

// Odoo 20 source: odoo-old/addons/project_sale_expense/models/hr_expense.py.
// Odoo case: tests/test_project_sale_expense.py::test_compute_analytic_distribution_expense
// (:99-155): account_1 on plan 1, account_2 on plan 1, account_3 on plan 2.

const PLAN_1 = 1n;
const PLAN_2 = 2n;
const ACCOUNT_1 = 11n;
const ACCOUNT_2 = 12n;
const ACCOUNT_3 = 13n;

const rootPlans = new Map<bigint, bigint | null>([
  [ACCOUNT_1, PLAN_1],
  [ACCOUNT_2, PLAN_1],
  [ACCOUNT_3, PLAN_2],
]);

describe('_compute_analytic_distribution (hr_expense.py:9-41)', () => {
  test('different root plans keep both distributions', () => {
    // test_compute_analytic_distribution_expense: project on account_3 (plan 2),
    // expense distribution on account_1 (plan 1).
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { [String(ACCOUNT_1)]: 100 },
        projectDistribution: { [String(ACCOUNT_3)]: 100 },
        accountRootPlans: rootPlans,
      }),
    ).toEqual({ [String(ACCOUNT_1)]: 100, [String(ACCOUNT_3)]: 100 });
  });

  test('project without distribution keeps the expense distribution', () => {
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { [String(ACCOUNT_1)]: 100 },
        projectDistribution: null,
        accountRootPlans: rootPlans,
      }),
    ).toEqual({ [String(ACCOUNT_1)]: 100 });
  });

  test('same root plan keeps only the project distribution', () => {
    // test_compute_analytic_distribution_expense: account_2 shares plan 1.
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { [String(ACCOUNT_1)]: 100 },
        projectDistribution: { [String(ACCOUNT_2)]: 100 },
        accountRootPlans: rootPlans,
      }),
    ).toEqual({ [String(ACCOUNT_2)]: 100 });
  });

  test('a combined key with several account ids checks every account plan', () => {
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { [String(ACCOUNT_1)]: 60 },
        projectDistribution: { [String(ACCOUNT_3)]: 100 },
        accountRootPlans: new Map([
          [ACCOUNT_1, PLAN_1],
          [ACCOUNT_3, PLAN_2],
          [20n, PLAN_2],
        ]),
      }),
    ).toEqual({ [String(ACCOUNT_1)]: 60, [String(ACCOUNT_3)]: 100 });

    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { '11,20': 100 },
        projectDistribution: { [String(ACCOUNT_3)]: 100 },
        accountRootPlans: new Map([
          [ACCOUNT_1, PLAN_1],
          [20n, PLAN_2],
          [ACCOUNT_3, PLAN_2],
        ]),
      }),
    ).toEqual({ [String(ACCOUNT_3)]: 100 });
  });

  test('accounts without a root plan never conflict, and empty input is empty', () => {
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { '99': 100 },
        projectDistribution: { '98': 100 },
        accountRootPlans: new Map([
          [99n, null],
          [98n, null],
        ]),
      }),
    ).toEqual({ '99': 100, '98': 100 });
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: null,
        projectDistribution: null,
        accountRootPlans: new Map(),
      }),
    ).toEqual({});
  });

  test('project keys win when both distributions share a key', () => {
    expect(
      computeExpenseAnalyticDistribution({
        expenseDistribution: { '11': 70 },
        projectDistribution: { '11': 100, '13': 100 },
        accountRootPlans: new Map([
          [11n, PLAN_1],
          [13n, PLAN_2],
        ]),
      }),
    ).toEqual({ '11': 100, '13': 100 });
  });
});

describe('_create_move (hr_expense.py:43-55)', () => {
  test('no sale order project leaves the distribution unchanged', () => {
    expect(
      planExpenseMoveDistribution({
        hasSaleOrderProject: false,
        projectHasAnalyticAccount: false,
        expenseDistribution: null,
        projectDistribution: { '13': 100 },
      }),
    ).toEqual({ action: 'unchanged' });
  });

  test('an expense distribution already set leaves it unchanged', () => {
    expect(
      planExpenseMoveDistribution({
        hasSaleOrderProject: true,
        projectHasAnalyticAccount: false,
        expenseDistribution: { '11': 100 },
        projectDistribution: { '13': 100 },
      }),
    ).toEqual({ action: 'unchanged' });
    // An empty dict is falsy in Odoo, so {} does not block the override.
    expect(
      planExpenseMoveDistribution({
        hasSaleOrderProject: true,
        projectHasAnalyticAccount: true,
        expenseDistribution: {},
        projectDistribution: { '13': 100 },
      }),
    ).toEqual({
      action: 'set-distribution',
      createProjectAnalyticAccount: false,
      distribution: { '13': 100 },
    });
  });

  test('project without analytic account needs creation then distribution', () => {
    expect(
      planExpenseMoveDistribution({
        hasSaleOrderProject: true,
        projectHasAnalyticAccount: false,
        expenseDistribution: null,
        projectDistribution: { '13': 100 },
      }),
    ).toEqual({
      action: 'set-distribution',
      createProjectAnalyticAccount: true,
      distribution: { '13': 100 },
    });
  });

  test('project with analytic account only needs the distribution', () => {
    expect(
      planExpenseMoveDistribution({
        hasSaleOrderProject: true,
        projectHasAnalyticAccount: true,
        expenseDistribution: null,
        projectDistribution: { '13': 100 },
      }),
    ).toEqual({
      action: 'set-distribution',
      createProjectAnalyticAccount: false,
      distribution: { '13': 100 },
    });
  });

  test('a null project distribution stays null and input is not mutated', () => {
    const projectDistribution = { '13': 100 };
    const plan = planExpenseMoveDistribution({
      hasSaleOrderProject: true,
      projectHasAnalyticAccount: true,
      expenseDistribution: null,
      projectDistribution: null,
    });
    expect(plan).toEqual({
      action: 'set-distribution',
      createProjectAnalyticAccount: false,
      distribution: null,
    });
    planExpenseMoveDistribution({
      hasSaleOrderProject: true,
      projectHasAnalyticAccount: true,
      expenseDistribution: null,
      projectDistribution,
    });
    expect(projectDistribution).toEqual({ '13': 100 });
  });
});
