import { describe, expect, test } from 'bun:test';

import {
  computeChildInternalLocationIds,
  computeCompleteName,
  computeReplenishLocation,
  computeWarehouseId,
} from '../index';
import type { LocationTreeNode } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_location.py unless a test
// cites an Odoo test file.

const location = (id: number, locationId: number | null, usage = 'internal'): LocationTreeNode => ({
  id: BigInt(id),
  name: `L${id}`,
  usage,
  locationId: locationId === null ? null : BigInt(locationId),
});

describe('computeCompleteName', () => {
  // _compute_complete_name, stock_location.py:129-134.
  test('a root location keeps its name', () => {
    expect(computeCompleteName({ name: 'Stock', usage: 'internal' })).toBe('Stock');
  });

  test('a child joins the parent complete name', () => {
    expect(
      computeCompleteName({
        name: 'Shelf A',
        usage: 'internal',
        parent: { completeName: 'WH/Stock' },
      }),
    ).toBe('WH/Stock/Shelf A');
  });

  test('a view location ignores its parent, like Odoo test_stock_flow.py:2904-2918', () => {
    expect(
      computeCompleteName({ name: 'Zone', usage: 'view', parent: { completeName: 'WH' } }),
    ).toBe('Zone');
  });

  test('the parent complete name is already recursive', () => {
    expect(
      computeCompleteName({
        name: 'Shelf A',
        usage: 'internal',
        parent: { completeName: 'WH/Stock/Zone' },
      }),
    ).toBe('WH/Stock/Zone/Shelf A');
  });
});

describe('computeWarehouseId', () => {
  // _compute_warehouse_id, stock_location.py:165-178.
  const warehouse = (warehouseId: number, viewLocationId: number, parentPath: string) => ({
    warehouseId: BigInt(warehouseId),
    viewLocationId: BigInt(viewLocationId),
    viewLocationParentPath: parentPath,
  });

  test('an unsaved location has no warehouse', () => {
    expect(computeWarehouseId({ parentPath: null, warehouses: [] })).toBeNull();
  });

  test('the warehouse whose view location contains the location wins', () => {
    expect(
      computeWarehouseId({
        parentPath: '1/5/10/',
        warehouses: [warehouse(7, 5, '1/5/')],
      }),
    ).toBe(7n);
  });

  test('the location can be the view location itself (parent_of includes self)', () => {
    expect(
      computeWarehouseId({
        parentPath: '1/5/',
        warehouses: [warehouse(7, 5, '1/5/')],
      }),
    ).toBe(7n);
  });

  test('the closest (deepest path) warehouse wins, like test_warehouse.py:781-802', () => {
    expect(
      computeWarehouseId({
        parentPath: '1/5/10/',
        warehouses: [warehouse(7, 1, '1/'), warehouse(8, 5, '1/5/')],
      }),
    ).toBe(8n);
    // Odoo test: the result does not depend on the warehouse sequence.
    expect(
      computeWarehouseId({
        parentPath: '1/5/10/',
        warehouses: [warehouse(8, 5, '1/5/'), warehouse(7, 1, '1/')],
      }),
    ).toBe(8n);
  });

  test('a warehouse outside the ancestry is ignored', () => {
    expect(
      computeWarehouseId({
        parentPath: '1/5/10/',
        warehouses: [warehouse(9, 6, '1/6/')],
      }),
    ).toBeNull();
  });

  test('two warehouses on one view location keep the first position and the last value', () => {
    // OrderedDict semantics: key order from the first insert, value from the last.
    expect(
      computeWarehouseId({
        parentPath: '1/5/10/',
        warehouses: [warehouse(7, 5, '1/5/'), warehouse(8, 5, '1/5/')],
      }),
    ).toBe(8n);
  });
});

describe('computeChildInternalLocationIds', () => {
  // _compute_child_internal_location_ids, stock_location.py:180-184.
  const tree = [
    location(1, null, 'view'),
    location(2, 1, 'internal'),
    location(3, 2, 'view'),
    location(4, 3, 'internal'),
    location(5, 2, 'supplier'),
    location(6, null, 'internal'),
  ];

  test('returns the root and internal descendants through view children', () => {
    expect(computeChildInternalLocationIds(2n, tree)).toEqual([2n, 4n]);
  });

  test('a view root is included only when its own usage is internal', () => {
    expect(computeChildInternalLocationIds(1n, tree)).toEqual([2n, 4n]);
  });

  test('other branches are excluded', () => {
    expect(computeChildInternalLocationIds(6n, tree)).toEqual([6n]);
  });

  test('the input search order is kept', () => {
    const reversed = [...tree].reverse();
    expect(computeChildInternalLocationIds(2n, reversed)).toEqual([4n, 2n]);
  });
});

describe('computeReplenishLocation', () => {
  // _compute_replenish_location, stock_location.py:186-190 (readonly=False).
  test('an internal location keeps its value', () => {
    expect(computeReplenishLocation('internal', true)).toBe(true);
    expect(computeReplenishLocation('internal', false)).toBe(false);
  });

  test('any other usage resets the flag', () => {
    for (const usage of ['view', 'supplier', 'customer', 'inventory', 'production', 'transit']) {
      expect(computeReplenishLocation(usage, true)).toBe(false);
    }
  });
});
