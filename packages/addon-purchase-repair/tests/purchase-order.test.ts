import { describe, expect, test } from 'bun:test';

import { buildRepairOrdersAction, collectRepairOrderIds, computeRepairCount } from '../index';

// Odoo 20 source: odoo-old/addons/purchase_repair/models/purchase_order.py
//   _compute_repair_count     :13-16
//   _get_repair_orders        :18-20
//   action_view_repair_orders :22-36
// Odoo tests (purchase_repair/tests/test_repair_purchase_flow.py):
//   test_repair_with_purchase_mto_link               :14-63
//   test_repair_smart_buttons_with_purchase_mtso_link :65-94
//   test_repair_purchase_count_with_grouped_rfq     :96-126

describe('collectRepairOrderIds (_get_repair_orders, :18-20)', () => {
  test('unions order-line destination moves and reference moves', () => {
    expect(
      collectRepairOrderIds({
        orderLineDestMoveRepairIds: [10n],
        referenceMoveRepairIds: [20n],
      }),
    ).toEqual([10n, 20n]);
  });

  test('dedupes while preserving first-seen order, like a recordset union', () => {
    expect(
      collectRepairOrderIds({
        orderLineDestMoveRepairIds: [10n, 20n, 10n],
        referenceMoveRepairIds: [20n, 30n],
      }),
    ).toEqual([10n, 20n, 30n]);
  });

  test('drops moves with no repair', () => {
    expect(
      collectRepairOrderIds({
        orderLineDestMoveRepairIds: [null, 10n, null],
        referenceMoveRepairIds: [null],
      }),
    ).toEqual([10n]);
  });

  test('no source repairs gives an empty list', () => {
    expect(
      collectRepairOrderIds({
        orderLineDestMoveRepairIds: [],
        referenceMoveRepairIds: [],
      }),
    ).toEqual([]);
  });
});

describe('computeRepairCount (_compute_repair_count, :13-16)', () => {
  test('counts distinct source repairs', () => {
    expect(
      computeRepairCount({
        orderLineDestMoveRepairIds: [10n, 10n],
        referenceMoveRepairIds: [20n],
      }),
    ).toBe(2);
  });

  test('a grouped RFQ serving two repairs counts both (test_repair_purchase_count_with_grouped_rfq)', () => {
    // One purchase order fulfilled two repairs: its line dest moves point to both.
    expect(
      computeRepairCount({
        orderLineDestMoveRepairIds: [101n, 102n],
        referenceMoveRepairIds: [],
      }),
    ).toBe(2);
  });
});

describe('buildRepairOrdersAction (action_view_repair_orders, :22-36)', () => {
  test('one source repair opens its form', () => {
    expect(buildRepairOrdersAction({ repairIds: [7n], purchaseName: 'P00001' })).toEqual({
      resModel: 'repair.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resId: 7n,
    });
  });

  test('several source repairs open a filtered list named after the purchase', () => {
    expect(buildRepairOrdersAction({ repairIds: [7n, 8n], purchaseName: 'P00001' })).toEqual({
      resModel: 'repair.order',
      type: 'ir.actions.act_window',
      viewMode: 'list,form',
      name: 'Repair Source of P00001',
      domain: [['id', 'in', [7n, 8n]]],
    });
  });

  test('no source repair returns the base form action', () => {
    expect(buildRepairOrdersAction({ repairIds: [], purchaseName: 'P00001' })).toEqual({
      resModel: 'repair.order',
      type: 'ir.actions.act_window',
      viewMode: 'form',
    });
  });

  test('the domain carries a copy of the ids', () => {
    const repairIds = [7n, 8n];
    const action = buildRepairOrdersAction({ repairIds, purchaseName: 'P00001' });
    expect(action.domain?.[0]?.[2]).toEqual([7n, 8n]);
    expect(action.domain?.[0]?.[2]).not.toBe(repairIds);
  });
});
