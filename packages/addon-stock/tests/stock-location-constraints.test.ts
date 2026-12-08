import { describe, expect, test } from 'bun:test';

import {
  findReplenishLocationConflict,
  findScrapLocationConflict,
  resolvePutawayFallback,
  selectPutawayRules,
} from '../index';
import type { LocationTreeNode, ReplenishLocationRecord } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_location.py.

const location = (id: number, locationId: number | null, usage = 'internal'): LocationTreeNode => ({
  id: BigInt(id),
  name: `L${id}`,
  usage,
  locationId: locationId === null ? null : BigInt(locationId),
});

const replenishRecord = (
  id: number,
  locationId: number | null,
  replenishLocation: boolean,
): ReplenishLocationRecord => ({
  ...location(id, locationId),
  replenishLocation,
});

describe('findReplenishLocationConflict', () => {
  // _check_replenish_location, stock_location.py:192-199. Odoo case:
  // test_proc_rule.py:459-490 sets replenish_location on a child of lot_stock.
  test('a location that is not a replenish location has no conflict', () => {
    const locations = [replenishRecord(1, null, false), replenishRecord(2, 1, true)];
    expect(findReplenishLocationConflict(locations[0], locations)).toBeNull();
  });

  test('a replenish child conflicts with its replenish parent', () => {
    // parent_of matches a record whose location_id is this location or an
    // ancestor, so the parent matches through its own parent.
    const grandparent = replenishRecord(1, null, false);
    const parent = replenishRecord(2, 1, true);
    const child = replenishRecord(3, 2, true);
    expect(findReplenishLocationConflict(child, [grandparent, parent, child])).toEqual(parent);
  });

  test('a root parent is not matched by parent_of, which reads location_id', () => {
    // Odoo quirk: the root parent's location_id is empty, so the child search
    // does not see it; the reverse check (the parent) does see the child.
    const parent = replenishRecord(1, null, true);
    const child = replenishRecord(2, 1, true);
    expect(findReplenishLocationConflict(child, [parent, child])).toBeNull();
  });

  test('a replenish parent conflicts with its replenish child', () => {
    const parent = replenishRecord(1, null, true);
    const child = replenishRecord(2, 1, true);
    expect(findReplenishLocationConflict(parent, [parent, child])).toEqual(child);
  });

  test('a deeper replenish descendant still conflicts', () => {
    const root = replenishRecord(1, null, true);
    const grandchild = replenishRecord(3, 2, true);
    expect(
      findReplenishLocationConflict(root, [root, replenishRecord(2, 1, false), grandchild]),
    ).toEqual(grandchild);
  });

  test('unrelated branches do not conflict', () => {
    const left = replenishRecord(1, null, true);
    const right = replenishRecord(3, null, true);
    expect(findReplenishLocationConflict(left, [left, right])).toBeNull();
  });

  test('the location itself is excluded', () => {
    const only = replenishRecord(1, null, true);
    expect(findReplenishLocationConflict(only, [only])).toBeNull();
  });
});

describe('findScrapLocationConflict', () => {
  // _check_scrap_location, stock_location.py:201-208.
  const mrpType = {
    id: 9n,
    name: 'Manufacturing',
    code: 'mrp_operation',
    defaultLocationDestId: 4n,
  };

  test('an inventory location used by a manufacturing type conflicts', () => {
    expect(findScrapLocationConflict({ id: 4n, usage: 'inventory' }, [mrpType])).toEqual(mrpType);
  });

  test('a non-inventory location never conflicts', () => {
    expect(findScrapLocationConflict({ id: 4n, usage: 'internal' }, [mrpType])).toBeNull();
  });

  test('another operation code does not conflict', () => {
    expect(
      findScrapLocationConflict({ id: 4n, usage: 'inventory' }, [{ ...mrpType, code: 'outgoing' }]),
    ).toBeNull();
  });

  test('another destination does not conflict', () => {
    expect(
      findScrapLocationConflict({ id: 4n, usage: 'inventory' }, [
        { ...mrpType, defaultLocationDestId: 5n },
      ]),
    ).toBeNull();
  });
});

describe('selectPutawayRules', () => {
  // The pure part of _get_putaway_strategy, stock_location.py:293-324.
  const products = [{ id: 10n, categoryId: 100n }];
  const categoryParentById = new Map([
    [100n, 90n],
    [90n, null],
  ]);

  test('rules are ordered by specificity: package type, product, same category, parent', () => {
    const rules = [
      { productId: null, categoryId: 90n, packageTypeIds: [] },
      { productId: null, categoryId: 100n, packageTypeIds: [] },
      { productId: 10n, categoryId: null, packageTypeIds: [] },
      { productId: 10n, categoryId: null, packageTypeIds: [5n] },
    ];
    expect(
      selectPutawayRules({
        products,
        categoryParentById,
        packageTypeId: 5n,
        rules,
      }),
    ).toEqual([3, 2, 1, 0]);
  });

  test('a rule on a parent category matches through the chain', () => {
    const rules = [{ productId: null, categoryId: 90n, packageTypeIds: [] }];
    expect(
      selectPutawayRules({ products, categoryParentById, packageTypeId: null, rules }),
    ).toEqual([0]);
  });

  test('a rule on an unrelated category is dropped', () => {
    const rules = [{ productId: null, categoryId: 80n, packageTypeIds: [] }];
    expect(
      selectPutawayRules({ products, categoryParentById, packageTypeId: null, rules }),
    ).toEqual([]);
  });

  test('a product rule for another product is dropped', () => {
    const rules = [{ productId: 11n, categoryId: null, packageTypeIds: [] }];
    expect(
      selectPutawayRules({ products, categoryParentById, packageTypeId: null, rules }),
    ).toEqual([]);
  });

  test('a package type rule needs the matching package type', () => {
    const rules = [{ productId: null, categoryId: null, packageTypeIds: [5n] }];
    expect(
      selectPutawayRules({ products, categoryParentById, packageTypeId: null, rules }),
    ).toEqual([]);
    expect(selectPutawayRules({ products, categoryParentById, packageTypeId: 6n, rules })).toEqual(
      [],
    );
    expect(selectPutawayRules({ products, categoryParentById, packageTypeId: 5n, rules })).toEqual([
      0,
    ]);
  });

  test('products with different categories empty the category chain', () => {
    const rules = [{ productId: null, categoryId: 90n, packageTypeIds: [] }];
    expect(
      selectPutawayRules({
        products: [
          { id: 10n, categoryId: 100n },
          { id: 11n, categoryId: 200n },
        ],
        categoryParentById,
        packageTypeId: null,
        rules,
      }),
    ).toEqual([]);
  });

  test('products sharing one category still resolve the chain', () => {
    const rules = [{ productId: null, categoryId: 90n, packageTypeIds: [] }];
    expect(
      selectPutawayRules({
        products: [
          { id: 10n, categoryId: 100n },
          { id: 11n, categoryId: 100n },
        ],
        categoryParentById,
        packageTypeId: null,
        rules,
      }),
    ).toEqual([0]);
  });
});

describe('resolvePutawayFallback', () => {
  // _get_putaway_strategy fallback, stock_location.py:326-330, 368-371.
  test('a view location falls back to its first child location', () => {
    expect(
      resolvePutawayFallback({ locationId: 1n, usage: 'view', childLocationIds: [4n, 5n] }),
    ).toBe(4n);
  });

  test('a view location without children stays itself', () => {
    expect(resolvePutawayFallback({ locationId: 1n, usage: 'view', childLocationIds: [] })).toBe(
      1n,
    );
  });

  test('an internal location stays itself even with children', () => {
    expect(
      resolvePutawayFallback({ locationId: 1n, usage: 'internal', childLocationIds: [4n] }),
    ).toBe(1n);
  });
});
