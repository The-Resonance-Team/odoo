import { describe, expect, test } from 'bun:test';

import { computeMoProjectValues, computeProcurementProjectValues } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp/models/stock.py.
//   StockRule._prepare_mo_vals             :9-13
//   StockMove._prepare_procurement_values :19-24
// Odoo test: odoo-old/addons/project_mrp/tests/test_mto_replenishment.py:10-45.

describe('computeMoProjectValues (StockRule._prepare_mo_vals, :9-13)', () => {
  test('the procurement project is kept on the manufacturing order', () => {
    // :11-12: if values.get('project_id'): res['project_id'] = values.get('project_id')
    expect(computeMoProjectValues({ product_id: 3n }, 7n)).toEqual({
      product_id: 3n,
      project_id: 7n,
    });
  });

  test('without a procurement project nothing is added', () => {
    expect(computeMoProjectValues({ product_id: 3n }, null)).toEqual({ product_id: 3n });
    expect(computeMoProjectValues({ product_id: 3n }, undefined)).toEqual({ product_id: 3n });
  });

  test('the base values are not mutated', () => {
    const values = { product_id: 3n };
    computeMoProjectValues(values, 7n);
    expect(values).toEqual({ product_id: 3n });
  });
});

describe('computeProcurementProjectValues (StockMove._prepare_procurement_values, :19-24)', () => {
  test('the MTO child MO gets the project of the MO consuming it', () => {
    // test_mto_replenishment.py:43-45: child.project_id == project.
    // :21-23: project = self.production_group_id.production_ids.project_id
    //         if len(project) == 1: res['project_id'] = project.id
    expect(computeProcurementProjectValues({}, [{ projectId: 7n }])).toEqual({ project_id: 7n });
  });

  test('the project recordset collapses duplicates', () => {
    expect(computeProcurementProjectValues({}, [{ projectId: 7n }, { projectId: 7n }])).toEqual({
      project_id: 7n,
    });
  });

  test('empty production projects are skipped', () => {
    expect(computeProcurementProjectValues({}, [{ projectId: null }, { projectId: 7n }])).toEqual({
      project_id: 7n,
    });
  });

  test('no or several distinct projects carry none', () => {
    expect(computeProcurementProjectValues({}, [])).toEqual({});
    expect(computeProcurementProjectValues({}, [{ projectId: null }])).toEqual({});
    expect(computeProcurementProjectValues({}, [{ projectId: 7n }, { projectId: 8n }])).toEqual({});
  });

  test('the base values are kept and not mutated', () => {
    const values = { location_id: 3n };
    expect(computeProcurementProjectValues(values, [{ projectId: 7n }])).toEqual({
      location_id: 3n,
      project_id: 7n,
    });
    expect(values).toEqual({ location_id: 3n });
  });
});
