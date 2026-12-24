import { describe, expect, test } from 'bun:test';

import { buildNewPickingValues, resolveNewPickingProjectId } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase_stock/models/stock_move.py
//   _get_new_picking_values :9-12
// Odoo case: tests/test_subcontracting_project.py
//   test_project_is_propagated_to_subcontracting_resupply_picking (:65-80)
//   asserts the receipt picking inherits the project from the PO.

describe('resolveNewPickingProjectId (stock_move.py:12)', () => {
  test('the context project wins over the purchase order project', () => {
    // :12 self.env.context.get('project_id') or ...project_id.id
    expect(resolveNewPickingProjectId({ contextProjectId: 21n, purchaseOrderProjectId: 11n })).toBe(
      21n,
    );
  });

  test('a missing context falls back to the purchase order project', () => {
    expect(
      resolveNewPickingProjectId({ contextProjectId: null, purchaseOrderProjectId: 11n }),
    ).toBe(11n);
  });

  test('a falsy context project id falls back to the purchase order project', () => {
    expect(resolveNewPickingProjectId({ contextProjectId: 0n, purchaseOrderProjectId: 11n })).toBe(
      11n,
    );
  });

  test('no project on either side yields null', () => {
    expect(
      resolveNewPickingProjectId({ contextProjectId: null, purchaseOrderProjectId: null }),
    ).toBe(null);
  });
});

describe('buildNewPickingValues (stock_move.py:9-12)', () => {
  const superValues = { origin: 'PO0001', picking_type_id: 5n };

  test('the context project is added to the super values', () => {
    expect(
      buildNewPickingValues({
        superValues,
        contextProjectId: 21n,
        purchaseOrderProjectId: 11n,
      }),
    ).toEqual({ origin: 'PO0001', picking_type_id: 5n, project_id: 21n });
  });

  test('the purchase order project is used when the context has none', () => {
    // Odoo case: receipt picking inherits project from PO.
    expect(
      buildNewPickingValues({
        superValues,
        contextProjectId: null,
        purchaseOrderProjectId: 42n,
      }),
    ).toEqual({ origin: 'PO0001', picking_type_id: 5n, project_id: 42n });
  });

  test('project_id is always written and False when no project applies', () => {
    expect(
      buildNewPickingValues({
        superValues,
        contextProjectId: null,
        purchaseOrderProjectId: null,
      }),
    ).toEqual({ origin: 'PO0001', picking_type_id: 5n, project_id: false });
  });

  test('a project_id from super is overwritten (:10-12)', () => {
    expect(
      buildNewPickingValues({
        superValues: { project_id: 99n },
        contextProjectId: null,
        purchaseOrderProjectId: 11n,
      }),
    ).toEqual({ project_id: 11n });
  });

  test('a super project_id is cleared to False when no project applies', () => {
    expect(
      buildNewPickingValues({
        superValues: { project_id: 99n },
        contextProjectId: null,
        purchaseOrderProjectId: null,
      }),
    ).toEqual({ project_id: false });
  });

  test('the super values object is not mutated', () => {
    const input = { origin: 'PO0001' };
    buildNewPickingValues({
      superValues: input,
      contextProjectId: 7n,
      purchaseOrderProjectId: null,
    });
    expect(input).toEqual({ origin: 'PO0001' });
  });
});
