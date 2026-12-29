import { describe, expect, test } from 'bun:test';

import {
  buildProjectAnalyticDistribution,
  computePurchaseLineAnalyticDistribution,
  isProjectPurchaseLine,
  projectAnalyticAccountIds,
  PURCHASE_LINE_ANALYTIC_DEPENDS,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase/models/purchase_order_line.py.
//   _compute_analytic_distribution :9-29
// The project distribution helpers are analytic/models/analytic_line.py:61-73.
// Odoo test: odoo-old/addons/project_purchase/tests/test_project_purchase.py:45-84
// (one distribution model on the product, one on the partner).

const account = (id: bigint, rootPlanId: bigint) => ({ id, rootPlanId });

describe('isProjectPurchaseLine (line filter, :12)', () => {
  test('a product line with an order project is a project line', () => {
    expect(
      isProjectPurchaseLine({ displayType: false, contextProjectId: null, orderProjectId: 7n }),
    ).toBe(true);
  });

  test('the context project also selects the line', () => {
    expect(
      isProjectPurchaseLine({ displayType: false, contextProjectId: 9n, orderProjectId: null }),
    ).toBe(true);
  });

  test('a note or section line is not a project line', () => {
    // :12: not l.display_type and (ctx_project or l.order_id.project_id)
    expect(
      isProjectPurchaseLine({ displayType: 'line_note', contextProjectId: 9n, orderProjectId: 7n }),
    ).toBe(false);
  });

  test('a line without any project is not a project line', () => {
    expect(
      isProjectPurchaseLine({ displayType: false, contextProjectId: null, orderProjectId: null }),
    ).toBe(false);
  });
});

describe('projectAnalyticAccountIds (_get_analytic_accounts, analytic_line.py:61-66)', () => {
  test('empty plan columns are dropped and the plan order is kept', () => {
    expect(projectAnalyticAccountIds([null, 3n, undefined, 5n])).toEqual([3n, 5n]);
  });

  test('no plan column yields no account', () => {
    expect(projectAnalyticAccountIds([])).toEqual([]);
  });
});

describe('buildProjectAnalyticDistribution (_get_analytic_distribution, analytic_line.py:68-73)', () => {
  test('the account ids are joined in plan order at 100%', () => {
    // :68-73: key = ','.join(ids), distribution = {key: 100}
    expect(buildProjectAnalyticDistribution([3n, 5n])).toEqual({ '3,5': 100 });
  });

  test('a project without accounts has an empty distribution', () => {
    // :73: return {} if not accounts
    expect(buildProjectAnalyticDistribution([])).toEqual({});
  });
});

describe('computePurchaseLineAnalyticDistribution (_compute_analytic_distribution, :15-29)', () => {
  test('the project account joins the distribution-model accounts (test :68-78)', () => {
    // The product model gives accounts 1,2 and the partner model account 3;
    // project1's account is 4 in another root plan.
    const distribution = { '1,2,3': 100 };
    const catalog = [account(1n, 11n), account(2n, 12n), account(3n, 13n), account(4n, 21n)];
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution,
        projectAccounts: [account(4n, 21n)],
        catalog,
      }),
    ).toEqual({ '1,2,3,4': 100 });
  });

  test('the account is not added twice on lines created after the project is set (:80-84)', () => {
    const distribution = { '1,2,3,4': 100 };
    const catalog = [account(1n, 11n), account(2n, 12n), account(3n, 13n), account(4n, 21n)];
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution,
        projectAccounts: [account(4n, 21n)],
        catalog,
      }),
    ).toEqual(distribution);
  });

  test('an account whose root plan is already used is not added', () => {
    // :21-23: filtered(lambda account: account.root_plan_id not in applied_root_plans)
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: { '1': 100 },
        projectAccounts: [account(4n, 11n)],
        catalog: [account(1n, 11n)],
      }),
    ).toEqual({ '1': 100 });
  });

  test('only the project accounts of unused root plans are added, in plan order', () => {
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: { '1': 100 },
        projectAccounts: [account(4n, 11n), account(5n, 12n), account(6n, 12n)],
        catalog: [account(1n, 11n)],
      }),
    ).toEqual({ '1,5,6': 100 });
  });

  test('every distribution key gets the project accounts and keeps its percentage', () => {
    // :24-27: the dict comprehension over the existing items.
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: { '1': 40, '2': 60 },
        projectAccounts: [account(3n, 13n)],
        catalog: [account(1n, 11n), account(2n, 12n)],
      }),
    ).toEqual({ '1,3': 40, '2,3': 60 });
  });

  test('an empty distribution becomes the project distribution (:28-29)', () => {
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: {},
        projectAccounts: [account(4n, 21n), account(5n, 22n)],
        catalog: [],
      }),
    ).toEqual({ '4,5': 100 });
  });

  test('an empty distribution without project accounts stays empty', () => {
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: null,
        projectAccounts: [],
        catalog: [],
      }),
    ).toEqual({});
  });

  test('an account id missing from the catalog has no root plan and does not block', () => {
    // Browsing a deleted id yields an empty recordset, so it applies no plan.
    expect(
      computePurchaseLineAnalyticDistribution({
        distribution: { '99': 100 },
        projectAccounts: [account(4n, 21n)],
        catalog: [],
      }),
    ).toEqual({ '99,4': 100 });
  });

  test('the input distribution is not mutated and a fresh object is returned', () => {
    const distribution = { '1': 100 };
    const result = computePurchaseLineAnalyticDistribution({
      distribution,
      projectAccounts: [account(4n, 11n)],
      catalog: [account(1n, 11n)],
    });
    expect(distribution).toEqual({ '1': 100 });
    expect(result).not.toBe(distribution);
  });
});

describe('PURCHASE_LINE_ANALYTIC_DEPENDS (@api.depends, :9)', () => {
  test('the compute depends on the product, the order partner and the order project', () => {
    expect(PURCHASE_LINE_ANALYTIC_DEPENDS).toEqual([
      'product_id',
      'order_id.partner_id',
      'order_id.project_id',
    ]);
  });
});
