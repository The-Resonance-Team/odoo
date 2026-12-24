import { describe, expect, test } from 'bun:test';

import { buildProjectPurchaseOrderLineDomain, buildProjectPurchaseOrdersAction } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase/models/project_project.py.
//   action_open_project_purchase_orders :43-57
// project_purchase ships no test for this action at the pin; the
// analytic_distribution search it relies on is
// analytic/models/analytic_mixin.py:81-119.

const baseAction = {
  id: 8,
  name: 'Purchase Orders',
  res_model: 'purchase.order',
  view_mode: 'list,form',
  type: 'ir.actions.act_window',
  context: { from_action: true },
};

describe('buildProjectPurchaseOrderLineDomain (search domain, :44-48)', () => {
  test('the two leaves are ORed', () => {
    // '|', ('analytic_distribution', 'in', ids), ('order_id.project_id', '=', id)
    expect(buildProjectPurchaseOrderLineDomain([10n, 11n], 7n)).toEqual({
      op: 'or',
      operands: [
        { field: 'analytic_distribution', operator: 'in', value: [10n, 11n] },
        { field: 'order_id.project_id', operator: '=', value: 7n },
      ],
    });
  });

  test('a project without accounts keeps an empty id list', () => {
    // Odoo's analytic distribution search optimizes `in []` to a false domain.
    const domain = buildProjectPurchaseOrderLineDomain([], 7n);
    expect(domain.operands[0]).toEqual({
      field: 'analytic_distribution',
      operator: 'in',
      value: [],
    });
  });
});

describe('buildProjectPurchaseOrdersAction (action_open_project_purchase_orders, :43-57)', () => {
  test('the action is restricted to the searched orders with the project default (:50-52)', () => {
    const action = buildProjectPurchaseOrdersAction({
      action: baseAction,
      projectId: 7n,
      purchaseOrderIds: [2n, 3n],
      fromEmbeddedAction: false,
    });
    expect(action).toEqual({
      ...baseAction,
      domain: [{ field: 'id', operator: 'in', value: [2n, 3n] }],
      context: { default_project_id: 7n },
    });
  });

  test('one order opens directly on its form (:54-56)', () => {
    const action = buildProjectPurchaseOrdersAction({
      action: baseAction,
      projectId: 7n,
      purchaseOrderIds: [2n],
      fromEmbeddedAction: false,
    });
    expect(action.views).toEqual([[false, 'form']]);
    expect(action.res_id).toBe(2n);
  });

  test('an embedded action keeps the list view for one order', () => {
    const action = buildProjectPurchaseOrdersAction({
      action: baseAction,
      projectId: 7n,
      purchaseOrderIds: [2n],
      fromEmbeddedAction: true,
    });
    expect(action).not.toHaveProperty('views');
    expect(action).not.toHaveProperty('res_id');
  });

  test('several orders keep the list view', () => {
    const action = buildProjectPurchaseOrdersAction({
      action: baseAction,
      projectId: 7n,
      purchaseOrderIds: [2n, 3n],
      fromEmbeddedAction: false,
    });
    expect(action).not.toHaveProperty('views');
    expect(action).not.toHaveProperty('res_id');
  });

  test('no order keeps the list view', () => {
    const action = buildProjectPurchaseOrdersAction({
      action: baseAction,
      projectId: 7n,
      purchaseOrderIds: [],
      fromEmbeddedAction: false,
    });
    expect(action.domain).toEqual([{ field: 'id', operator: 'in', value: [] }]);
    expect(action).not.toHaveProperty('views');
    expect(action).not.toHaveProperty('res_id');
  });

  test('the base action is not mutated and each domain is fresh', () => {
    const input = { ...baseAction };
    const first = buildProjectPurchaseOrdersAction({
      action: input,
      projectId: 7n,
      purchaseOrderIds: [2n],
      fromEmbeddedAction: false,
    });
    const second = buildProjectPurchaseOrdersAction({
      action: input,
      projectId: 7n,
      purchaseOrderIds: [2n],
      fromEmbeddedAction: false,
    });
    expect(input).toEqual(baseAction);
    expect(first.domain).not.toBe(second.domain);
  });
});
