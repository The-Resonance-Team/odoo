import { describe, expect, test } from 'bun:test';

import {
  buildSourcePurchaseAction,
  computeSubcontractingSourcePurchaseCount,
  selectSubcontractingSourcePurchaseIds,
  withPurchaseOrderToNotify,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/stock_picking.py:14-50.
// Odoo cases: test_mrp_subcontracting_purchase.py:149-181 (test_count_smart_buttons)
// and :181-263 (test_mixed_mto_subcontracting_source_button).

const moves = [
  {
    locationDestIsSubcontract: true,
    referenceMoves: [
      { isSubcontract: true, purchaseOrderId: 10n },
      { isSubcontract: false, purchaseOrderId: 20n },
      { isSubcontract: true, purchaseOrderId: 10n },
    ],
  },
  {
    locationDestIsSubcontract: false,
    referenceMoves: [{ isSubcontract: true, purchaseOrderId: 30n }],
  },
];

describe('selectSubcontractingSourcePurchaseIds (stock_picking.py:40-45)', () => {
  test('collects distinct source POs of subcontracted moves behind resupply moves', () => {
    expect(
      selectSubcontractingSourcePurchaseIds({ showSubcontractingDetailsVisible: false, moves }),
    ).toEqual([10n]);
    expect(
      computeSubcontractingSourcePurchaseCount({ showSubcontractingDetailsVisible: false, moves }),
    ).toBe(1);
  });

  test('returns none when subcontracting details are already visible', () => {
    expect(
      selectSubcontractingSourcePurchaseIds({ showSubcontractingDetailsVisible: true, moves }),
    ).toEqual([]);
    expect(
      computeSubcontractingSourcePurchaseCount({ showSubcontractingDetailsVisible: true, moves }),
    ).toBe(0);
  });
});

describe('buildSourcePurchaseAction (stock_picking.py:21-38)', () => {
  test('opens the form view for a single source PO', () => {
    expect(
      buildSourcePurchaseAction({ orderIds: [10n], listTitle: 'Source PO of PICK001' }),
    ).toEqual({
      res_model: 'purchase.order',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_id: 10n,
    });
  });

  test('opens a filtered list for several or zero source POs', () => {
    expect(
      buildSourcePurchaseAction({ orderIds: [10n, 11n], listTitle: 'Source PO of PICK001' }),
    ).toEqual({
      res_model: 'purchase.order',
      type: 'ir.actions.act_window',
      name: 'Source PO of PICK001',
      domain: [{ field: 'id', operator: 'in', value: [10n, 11n] }],
      view_mode: 'list,form',
    });
    expect(buildSourcePurchaseAction({ orderIds: [], listTitle: 'Title' }).domain).toEqual([
      { field: 'id', operator: 'in', value: [] },
    ]);
  });
});

describe('withPurchaseOrderToNotify (stock_picking.py:47-50)', () => {
  test('adds po_to_notify while keeping the base context', () => {
    expect(
      withPurchaseOrderToNotify({
        baseContext: { active_test: false },
        purchaseOrderIds: [10n, 11n],
      }),
    ).toEqual({
      active_test: false,
      po_to_notify: [10n, 11n],
    });
  });
});
