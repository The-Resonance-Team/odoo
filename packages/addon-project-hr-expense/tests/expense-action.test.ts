import { describe, expect, test } from 'bun:test';

import {
  buildExpenseAction,
  buildProjectExpenseDomain,
  buildProjectExpensesAction,
  EXPENSE_ACTION_FORM_VIEW,
  EXPENSE_ACTION_VIEWS,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_hr_expense/models/project_project.py.
//   _get_expense_action          :11-24
//   action_open_project_expenses :26-28
// project_hr_expense ships no test for these methods: tests/test_analytics.py
// only covers the analytic distribution. The action hr_expense.hr_expense_actions_all
// and the embedded actions are data (views/project_project_views.xml:1-21).

const baseAction = {
  id: 9,
  name: 'Expenses',
  res_model: 'hr.expense',
  view_mode: 'list,form,kanban,graph,pivot',
  type: 'ir.actions.act_window',
};
const projectId = 7n;

function input(overrides: Partial<Parameters<typeof buildExpenseAction>[0]> = {}) {
  return {
    action: baseAction,
    displayName: 'Expenses',
    projectId,
    domain: null,
    expenseIds: null,
    fromEmbeddedAction: false,
    ...overrides,
  };
}

describe('buildExpenseAction (_get_expense_action, :11-24)', () => {
  test('no domain and no expense ids return an empty action (:12-13)', () => {
    expect(buildExpenseAction(input())).toEqual({});
  });

  test('an empty domain and empty expense ids are falsy too (:12-13)', () => {
    expect(buildExpenseAction(input({ domain: [], expenseIds: [] }))).toEqual({});
  });

  test('the action fields are kept and the expense defaults are set (:14-20)', () => {
    const domain = [{ field: 'name', operator: '=', value: 'x' }];
    const action = buildExpenseAction(input({ domain }));
    expect(action).toMatchObject(baseAction);
    expect(action).toMatchObject({
      display_name: 'Expenses',
      views: EXPENSE_ACTION_VIEWS,
      context: { project_id: projectId },
      domain,
    });
  });

  test('one expense outside an embedded action opens its form (:21-23)', () => {
    const action = buildExpenseAction(input({ expenseIds: [42n] }));
    expect(action).toMatchObject({
      views: EXPENSE_ACTION_FORM_VIEW,
      res_id: 42n,
      domain: [{ field: 'id', operator: 'in', value: [42n] }],
    });
  });

  test('one expense inside an embedded action keeps the default views (:21)', () => {
    const action = buildExpenseAction(input({ expenseIds: [42n], fromEmbeddedAction: true }));
    expect(action).toMatchObject({ views: EXPENSE_ACTION_VIEWS });
    expect(action).not.toHaveProperty('res_id');
  });

  test('several expenses keep the default views (:21)', () => {
    const action = buildExpenseAction(input({ expenseIds: [42n, 43n] }));
    expect(action).toMatchObject({ views: EXPENSE_ACTION_VIEWS });
    expect(action).not.toHaveProperty('res_id');
  });

  test('a non-empty domain wins over the expense ids (:19)', () => {
    const domain = [{ field: 'name', operator: '=', value: 'x' }];
    const action = buildExpenseAction(input({ domain, expenseIds: [42n] }));
    expect(action).toMatchObject({ domain });
  });

  test('an empty domain falls back to the expense id domain (:19)', () => {
    const action = buildExpenseAction(input({ domain: [], expenseIds: [42n, 43n] }));
    expect(action).toMatchObject({ domain: [{ field: 'id', operator: 'in', value: [42n, 43n] }] });
  });

  test('a domain without expense ids does not crash outside an embedded action', () => {
    // Odoo :21 raises TypeError on len(None); the port treats it as not one.
    const action = buildExpenseAction(
      input({ domain: [{ field: 'id', operator: '=', value: 1n }] }),
    );
    expect(action).toMatchObject({ views: EXPENSE_ACTION_VIEWS });
    expect(action).not.toHaveProperty('res_id');
  });

  test('does not mutate the action and returns fresh view arrays', () => {
    const action = { ...baseAction };
    const first = buildExpenseAction(input({ action, expenseIds: [42n] }));
    const second = buildExpenseAction(input({ action, expenseIds: [42n] }));
    expect(action).toEqual(baseAction);
    expect(first.views).not.toBe(second.views);
    expect(first.views).not.toBe(EXPENSE_ACTION_VIEWS);
  });
});

describe('buildProjectExpenseDomain (action_open_project_expenses, :26-28)', () => {
  test('the domain filters on the analytic distribution of the account ids (:28)', () => {
    expect(buildProjectExpenseDomain([11n, 12n])).toEqual([
      { field: 'analytic_distribution', operator: 'in', value: [11n, 12n] },
    ]);
  });

  test('a project without an analytic account filters on an empty list (:28)', () => {
    expect(buildProjectExpenseDomain([])).toEqual([
      { field: 'analytic_distribution', operator: 'in', value: [] },
    ]);
  });

  test('the account ids are copied, not aliased', () => {
    const accountIds = [11n];
    const [leaf] = buildProjectExpenseDomain(accountIds);
    expect(leaf!.value).not.toBe(accountIds);
  });
});

describe('buildProjectExpensesAction (action_open_project_expenses, :26-28)', () => {
  test('it combines the project domain with the expense action (:27-28)', () => {
    const action = buildProjectExpensesAction({
      action: baseAction,
      displayName: 'Expenses',
      projectId,
      fromEmbeddedAction: true,
      accountIds: [11n],
    });
    expect(action).toMatchObject({
      ...baseAction,
      display_name: 'Expenses',
      context: { project_id: projectId },
      domain: [{ field: 'analytic_distribution', operator: 'in', value: [11n] }],
      views: EXPENSE_ACTION_VIEWS,
    });
    expect(action).not.toHaveProperty('res_id');
  });
});
