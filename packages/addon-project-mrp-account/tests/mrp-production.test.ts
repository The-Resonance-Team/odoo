import { describe, expect, test } from 'bun:test';

import {
  buildAnalyticAccountsAction,
  computeHasAnalyticAccount,
  findMissingMandatoryPlanNames,
  shouldRecomputeAnalyticOnProjectWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp_account/models/mrp_production.py
// (pinned 67611077d3ee). project_mrp_account ships only ORM integration tests
// (test_analytic_account.py, test_project_stock.py); these tests pin the pure
// decisions extracted from the source.

describe('computeHasAnalyticAccount (mrp_production.py:12-17)', () => {
  test('a project with analytic accounts is flagged', () => {
    expect(computeHasAnalyticAccount(1)).toBe(true);
    expect(computeHasAnalyticAccount(2)).toBe(true);
  });

  test('no analytic account means false', () => {
    // :17: has_analytic_account_per_project_id.get(..., False)
    expect(computeHasAnalyticAccount(0)).toBe(false);
  });
});

describe('buildAnalyticAccountsAction (mrp_production.py:19-27)', () => {
  test('opens the project analytic accounts', () => {
    expect(
      buildAnalyticAccountsAction({ analyticAccountIds: [3n, 5n], name: 'Analytic Accounts' }),
    ).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'account.analytic.account',
      domain: [{ field: 'id', operator: 'in', value: [3n, 5n] }],
      name: 'Analytic Accounts',
      view_mode: 'list,form',
    });
  });

  test('the domain ids are a fresh array', () => {
    const ids = [1n];
    const action = buildAnalyticAccountsAction({
      analyticAccountIds: ids,
      name: 'Analytic Accounts',
    });
    expect(action.domain[0]).toEqual({ field: 'id', operator: 'in', value: [1n] });
    (action.domain[0] as { value: bigint[] }).value.push(2n);
    expect(ids).toEqual([1n]);
  });
});

describe('shouldRecomputeAnalyticOnProjectWrite (mrp_production.py:29-36)', () => {
  test('a project change on a non-draft production triggers recomputation', () => {
    // :33: if 'project_id' in vals and production.state != 'draft'
    expect(shouldRecomputeAnalyticOnProjectWrite(true, 'confirmed')).toBe(true);
    expect(shouldRecomputeAnalyticOnProjectWrite(true, 'done')).toBe(true);
    expect(shouldRecomputeAnalyticOnProjectWrite(true, 'progress')).toBe(true);
  });

  test('draft productions and non-project writes do not trigger recomputation', () => {
    expect(shouldRecomputeAnalyticOnProjectWrite(true, 'draft')).toBe(false);
    expect(shouldRecomputeAnalyticOnProjectWrite(false, 'confirmed')).toBe(false);
  });
});

describe('findMissingMandatoryPlanNames (mrp_production.py:39-56)', () => {
  const plans = [
    { name: 'Plan A', applicability: 'mandatory', columnName: 'x_plan_a' },
    { name: 'Plan B', applicability: 'optional', columnName: 'x_plan_b' },
    { name: 'Plan C', applicability: 'mandatory', columnName: 'x_plan_c' },
  ];

  test('reports mandatory plans missing from the project', () => {
    expect(findMissingMandatoryPlanNames(plans, { x_plan_a: null, x_plan_c: 1n })).toEqual([
      'Plan A',
    ]);
  });

  test('optional plans and set mandatory plans are ignored', () => {
    expect(
      findMissingMandatoryPlanNames(plans, { x_plan_a: 1n, x_plan_b: null, x_plan_c: 2n }),
    ).toEqual([]);
  });

  test('all missing mandatory plans are reported in order', () => {
    expect(findMissingMandatoryPlanNames(plans, {})).toEqual(['Plan A', 'Plan C']);
  });
});
