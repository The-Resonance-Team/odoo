import { describe, expect, test } from 'bun:test';

import { applyProjectDistributionOnCreate, computeProjectAnalyticDistribution } from '../index';

// Odoo 20 source: odoo-old/addons/project_hr_expense/models/hr_expense.py.
//   _compute_analytic_distribution :7-14
//   create                         :16-24
// Odoo test: odoo-old/addons/project_hr_expense/tests/test_analytics.py:32-50.

const projectId = 7n;
const account1 = 11n;
const account2 = 22n;
// project.project._get_analytic_distribution (analytic_line.py:71-73) returns
// {str(account_id): 100} for the project's analytic account.
const projectDistribution1 = { [String(account1)]: 100 };
const projectDistribution2 = { [String(account2)]: 100 };

describe('computeProjectAnalyticDistribution (_compute_analytic_distribution, :7-14)', () => {
  test('the project distribution fills an empty expense distribution (:12-14)', () => {
    const result = computeProjectAnalyticDistribution({
      projectId,
      projectDistribution: projectDistribution1,
      currentDistribution: null,
      modelDistribution: null,
    });
    expect(result).toEqual({ fromProject: true, distribution: projectDistribution1 });
  });

  test('an existing expense distribution wins over the project one (:14)', () => {
    const current = { '99': 100 };
    const result = computeProjectAnalyticDistribution({
      projectId,
      projectDistribution: projectDistribution1,
      currentDistribution: current,
      modelDistribution: null,
    });
    expect(result).toEqual({ fromProject: true, distribution: current });
  });

  test('an empty expense distribution is falsy and takes the project one (:14)', () => {
    const result = computeProjectAnalyticDistribution({
      projectId,
      projectDistribution: projectDistribution1,
      currentDistribution: {},
      modelDistribution: null,
    });
    expect(result.distribution).toEqual(projectDistribution1);
  });

  test('the project branch ignores the distribution model (:12-14)', () => {
    const result = computeProjectAnalyticDistribution({
      projectId,
      projectDistribution: projectDistribution1,
      currentDistribution: null,
      modelDistribution: { '55': 100 },
    });
    expect(result).toEqual({ fromProject: true, distribution: projectDistribution1 });
  });

  test('without a project the super compute keeps a non-empty model distribution (:8-10)', () => {
    const model = { '55': 100 };
    const result = computeProjectAnalyticDistribution({
      projectId: null,
      projectDistribution: projectDistribution1,
      currentDistribution: { '99': 100 },
      modelDistribution: model,
    });
    expect(result).toEqual({ fromProject: false, distribution: model });
  });

  test('without a project the super compute falls back to the current distribution (:8-10)', () => {
    const current = { '99': 100 };
    const result = computeProjectAnalyticDistribution({
      projectId: null,
      projectDistribution: projectDistribution1,
      currentDistribution: current,
      modelDistribution: null,
    });
    expect(result).toEqual({ fromProject: false, distribution: current });
  });

  test('test_project_analytics_to_expense: create then recompute after the account changed (test_analytics.py:32-50)', () => {
    // :33-42 - creating an expense in the project context takes account 1.
    const [created] = applyProjectDistributionOnCreate({
      projectId,
      projectDistribution: projectDistribution1,
      valsList: [{ name: 'Expense', employee_id: 3n, product_id: 4n }],
    });
    expect(created!.analytic_distribution).toEqual({ [String(account1)]: 100 });

    // :43-50 - the project account becomes account 2; a reset expense takes it.
    const recomputed = computeProjectAnalyticDistribution({
      projectId,
      projectDistribution: projectDistribution2,
      currentDistribution: null,
      modelDistribution: null,
    });
    expect(recomputed.distribution).toEqual({ [String(account2)]: 100 });
  });
});

describe('applyProjectDistributionOnCreate (create, :16-24)', () => {
  test('a vals without the key gets the project distribution (:19-23)', () => {
    const valsList = [{ name: 'Expense' }, { name: 'Other', analytic_distribution: null }];
    const result = applyProjectDistributionOnCreate({
      projectId,
      projectDistribution: projectDistribution1,
      valsList,
    });
    expect(result).toEqual([
      { name: 'Expense', analytic_distribution: projectDistribution1 },
      { name: 'Other', analytic_distribution: null },
    ]);
  });

  test('an existing key is kept even when its value is false (:23)', () => {
    // Python vals.get('analytic_distribution', default) returns the false value.
    const [result] = applyProjectDistributionOnCreate({
      projectId,
      projectDistribution: projectDistribution1,
      valsList: [{ analytic_distribution: null }],
    });
    expect(result).toEqual({ analytic_distribution: null });
  });

  test('without a project context the vals are unchanged (:18-19)', () => {
    const [result] = applyProjectDistributionOnCreate({
      projectId: null,
      projectDistribution: projectDistribution1,
      valsList: [{ name: 'Expense' }],
    });
    expect(result).toEqual({ name: 'Expense' });
  });

  test('an empty project distribution changes nothing (:21)', () => {
    const [result] = applyProjectDistributionOnCreate({
      projectId,
      projectDistribution: {},
      valsList: [{ name: 'Expense' }],
    });
    expect(result).toEqual({ name: 'Expense' });
  });

  test('the input vals are not mutated and each result is a new object (:22-23)', () => {
    const vals = { name: 'Expense' };
    const valsList = [vals];
    const [result] = applyProjectDistributionOnCreate({
      projectId,
      projectDistribution: projectDistribution1,
      valsList,
    });
    expect(vals).toEqual({ name: 'Expense' });
    expect(result).not.toBe(vals);
    expect(result).toEqual({ name: 'Expense', analytic_distribution: projectDistribution1 });
  });
});
