import { describe, expect, test } from 'bun:test';

import { computePurchaseOrdersCounts, PURCHASE_ORDERS_COUNT_FIELD } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase/models/project_project.py.
//   purchase_orders_count          :7
//   _compute_purchase_orders_count :9-37
// Odoo test: odoo-old/addons/project_purchase/tests/test_project_purchase.py:86-131

describe('computePurchaseOrdersCounts (_compute_purchase_orders_count, :9-37)', () => {
  test('a project with an analytic account counts linked orders and unlinked lines (test :86-113)', () => {
    // PO1 has no project but its line distributes on the project account;
    // PO2 and PO3 are linked to project1; PO3 distributes on it as well and
    // is therefore not counted twice by the line query (:22-23).
    const counts = computePurchaseOrdersCounts({
      projects: [{ id: 1n, accountId: 10n }],
      ordersByProject: [{ projectId: 1n, orderIds: [2n, 3n] }],
      linesByAccount: [{ accountId: 10n, count: 1 }],
    });
    expect(counts.get(1n)).toBe(3);
  });

  test('a project without an analytic account counts its linked orders (test :115-131)', () => {
    const counts = computePurchaseOrdersCounts({
      projects: [{ id: 2n, accountId: null }],
      ordersByProject: [{ projectId: 2n, orderIds: [4n, 5n] }],
      linesByAccount: [],
    });
    expect(counts.get(2n)).toBe(2);
  });

  test('a project without orders counts zero', () => {
    const counts = computePurchaseOrdersCounts({
      projects: [
        { id: 3n, accountId: 10n },
        { id: 4n, accountId: null },
      ],
      ordersByProject: [],
      linesByAccount: [],
    });
    expect(counts.get(3n)).toBe(0);
    expect(counts.get(4n)).toBe(0);
  });

  test('line counts are only added through the project account', () => {
    const counts = computePurchaseOrdersCounts({
      projects: [{ id: 5n, accountId: 20n }],
      ordersByProject: [{ projectId: 5n, orderIds: [6n] }],
      linesByAccount: [
        { accountId: 20n, count: 2 },
        { accountId: 21n, count: 9 },
      ],
    });
    expect(counts.get(5n)).toBe(3);
  });

  test('two projects sharing an analytic account keep the last order count', () => {
    // :35: {project.account_id.id: len(orders) for ...} keeps one entry per
    // account, so both projects read the last row's count.
    const counts = computePurchaseOrdersCounts({
      projects: [
        { id: 7n, accountId: 30n },
        { id: 8n, accountId: 30n },
      ],
      ordersByProject: [
        { projectId: 7n, orderIds: [9n] },
        { projectId: 8n, orderIds: [10n, 11n] },
      ],
      linesByAccount: [],
    });
    expect(counts.get(7n)).toBe(2);
    expect(counts.get(8n)).toBe(2);
  });

  test('the count field keeps its label, group and translation metadata', () => {
    expect(PURCHASE_ORDERS_COUNT_FIELD).toEqual({
      name: 'purchase_orders_count',
      string: '# Purchase Orders',
      groups: 'purchase.group_purchase_user',
      exportStringTranslation: false,
    });
  });
});
