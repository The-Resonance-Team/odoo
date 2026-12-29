import { describe, expect, test } from 'bun:test';

import { resolveStockMoveProjectContext } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase_stock/models/purchase_order_line.py
//   _create_stock_moves :9-17
// Odoo case: tests/test_subcontracting_project.py
//   test_project_is_propagated_to_subcontracting_resupply_picking (:44-80)
//   asserts the receipt picking and the subcontracting resupply picking carry
//   the project of the PO; the context delta below is the pure part of that
//   propagation.

describe('resolveStockMoveProjectContext (purchase_order_line.py:9-17)', () => {
  test('a picking project wins over the order project (:16)', () => {
    // :16 project := picking.project_id if picking else self.order_id.project_id
    expect(
      resolveStockMoveProjectContext({
        hasPicking: true,
        pickingProjectId: 21n,
        orderProjectId: 11n,
      }),
    ).toEqual({ project_id: 21n });
  });

  test('a picking without a project does not fall back to the order project (:16)', () => {
    expect(
      resolveStockMoveProjectContext({
        hasPicking: true,
        pickingProjectId: null,
        orderProjectId: 11n,
      }),
    ).toEqual({});
  });

  test('without a picking the order project is used (:16-17)', () => {
    expect(
      resolveStockMoveProjectContext({
        hasPicking: false,
        pickingProjectId: 21n,
        orderProjectId: 11n,
      }),
    ).toEqual({ project_id: 11n });
  });

  test('no project on either side leaves the move context unchanged (:17)', () => {
    expect(
      resolveStockMoveProjectContext({
        hasPicking: false,
        pickingProjectId: null,
        orderProjectId: null,
      }),
    ).toEqual({});
  });

  test('a falsy project id is treated as an empty many2one (:16)', () => {
    expect(
      resolveStockMoveProjectContext({
        hasPicking: true,
        pickingProjectId: 0n,
        orderProjectId: 11n,
      }),
    ).toEqual({});
  });

  test('the subcontracting resupply picks up the receipt project', () => {
    // Odoo case test_project_is_propagated_to_subcontracting_resupply_picking:
    // the PO has a project, so super()._create_stock_moves(picking) yields
    // moves whose context carries that project for the resupply creation.
    expect(
      resolveStockMoveProjectContext({
        hasPicking: true,
        pickingProjectId: 42n,
        orderProjectId: 42n,
      }),
    ).toEqual({ project_id: 42n });
  });
});
