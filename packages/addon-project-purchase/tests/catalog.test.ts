import { describe, expect, test } from 'bun:test';

import { buildCatalogUpdateParams, computeCatalogContextUpdate } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase
//   controllers/catalog.py:10-14       product_catalog_update_order_line_info
//   static/src/product_catalog/kanban_record.js:6-11
//                                      _getUpdateQuantityAndGetPriceParams
// project_purchase ships no test for the catalog bridges at the pin.

describe('computeCatalogContextUpdate (catalog controller, :11-14)', () => {
  test('a project id updates the request context', () => {
    // :12-13: if project_id := kwargs.get('project_id'):
    //             request.update_context(project_id=project_id)
    expect(computeCatalogContextUpdate(7n)).toEqual({ project_id: 7n });
  });

  test('a missing or empty project id updates nothing', () => {
    expect(computeCatalogContextUpdate(null)).toEqual({});
    expect(computeCatalogContextUpdate(undefined)).toEqual({});
    expect(computeCatalogContextUpdate(0n)).toEqual({});
  });
});

describe('buildCatalogUpdateParams (kanban record patch, :6-11)', () => {
  test('the project id is added to the super parameters', () => {
    expect(buildCatalogUpdateParams({ product_id: 3n, quantity: 2 }, { project_id: 7n })).toEqual({
      product_id: 3n,
      quantity: 2,
      project_id: 7n,
    });
  });

  test('a context project overrides a base parameter of the same name', () => {
    // The patch spreads super() first and sets project_id after it.
    expect(buildCatalogUpdateParams({ project_id: 1n }, { project_id: 7n }).project_id).toBe(7n);
  });

  test('the key is present but undefined without a context project', () => {
    const params = buildCatalogUpdateParams({ quantity: 2 }, {});
    expect('project_id' in params).toBe(true);
    expect(params.project_id).toBeUndefined();
  });

  test('the base parameters are not mutated', () => {
    const base = { quantity: 2 };
    buildCatalogUpdateParams(base, { project_id: 7n });
    expect(base).toEqual({ quantity: 2 });
  });
});
