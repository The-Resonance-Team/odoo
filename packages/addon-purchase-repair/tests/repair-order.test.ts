import { describe, expect, test } from 'bun:test';

import { buildPurchaseOrdersAction, collectPurchaseOrderIds, computePurchaseCount } from '../index';

// Odoo 20 source: odoo-old/addons/purchase_repair/models/repair_order.py
//   _compute_purchase_count      :12-15
//   _get_purchase_orders         :17-19
//   action_view_purchase_orders  :21-35
// Odoo tests (purchase_repair/tests/test_repair_purchase_flow.py):
//   test_repair_with_purchase_mto_link               :14-63
//   test_repair_smart_buttons_with_purchase_mtso_link :65-94
//   test_repair_purchase_count_with_grouped_rfq     :96-126

describe('collectPurchaseOrderIds (_get_purchase_orders, :17-19)', () => {
  test('unions move-created purchase lines and reference purchases', () => {
    expect(
      collectPurchaseOrderIds({
        moveCreatedPurchaseLineOrderIds: [1n],
        referencePurchaseIds: [2n],
      }),
    ).toEqual([1n, 2n]);
  });

  test('dedupes while preserving first-seen order, like a recordset union', () => {
    expect(
      collectPurchaseOrderIds({
        moveCreatedPurchaseLineOrderIds: [1n, 2n, 1n],
        referencePurchaseIds: [2n, 3n],
      }),
    ).toEqual([1n, 2n, 3n]);
  });

  test('drops lines with no purchase order', () => {
    expect(
      collectPurchaseOrderIds({
        moveCreatedPurchaseLineOrderIds: [null, 1n, null],
        referencePurchaseIds: [null],
      }),
    ).toEqual([1n]);
  });

  test('no generated purchase gives an empty list', () => {
    expect(
      collectPurchaseOrderIds({
        moveCreatedPurchaseLineOrderIds: [],
        referencePurchaseIds: [],
      }),
    ).toEqual([]);
  });
});

describe('computePurchaseCount (_compute_purchase_count, :12-15)', () => {
  test('counts distinct generated purchase orders', () => {
    expect(
      computePurchaseCount({
        moveCreatedPurchaseLineOrderIds: [1n, 1n],
        referencePurchaseIds: [2n],
      }),
    ).toBe(2);
  });

  test('an MTO repair linked to one purchase counts one (test_repair_with_purchase_mto_link)', () => {
    expect(
      computePurchaseCount({
        moveCreatedPurchaseLineOrderIds: [5n],
        referencePurchaseIds: [],
      }),
    ).toBe(1);
  });
});

describe('buildPurchaseOrdersAction (action_view_purchase_orders, :21-35)', () => {
  test('one purchase order opens its form', () => {
    expect(buildPurchaseOrdersAction({ purchaseIds: [5n] })).toEqual({
      resModel: 'purchase.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resId: 5n,
    });
  });

  test('several purchase orders open a filtered list', () => {
    expect(buildPurchaseOrdersAction({ purchaseIds: [5n, 6n] })).toEqual({
      resModel: 'purchase.order',
      type: 'ir.actions.act_window',
      viewMode: 'list,form',
      name: 'Purchase Orders',
      domain: [['id', 'in', [5n, 6n]]],
    });
  });

  test('no purchase order returns the base form action', () => {
    expect(buildPurchaseOrdersAction({ purchaseIds: [] })).toEqual({
      resModel: 'purchase.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
    });
  });

  test('the domain carries a copy of the ids', () => {
    const purchaseIds = [5n, 6n];
    const action = buildPurchaseOrdersAction({ purchaseIds });
    expect(action.domain?.[0]?.[2]).toEqual([5n, 6n]);
    expect(action.domain?.[0]?.[2]).not.toBe(purchaseIds);
  });
});
