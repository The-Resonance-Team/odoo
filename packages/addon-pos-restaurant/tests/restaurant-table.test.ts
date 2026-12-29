import { describe, expect, test } from 'bun:test';

import { computeDisplayName, nextParentId, rootTableId, tableIsParent, tableName } from '../index';
import type { TableLink } from '../index';

// Odoo sources: models/restaurant_table.js and models/pos_restaurant.py.

const tables: Record<number, TableLink> = {
  1: { id: 1 },
  2: { id: 2, parentId: 1 },
  3: { id: 3, parentId: 2 },
  4: { id: 4, parentId: 3 },
};
const byId = (id: number) => tables[id];

describe('tableIsParent', () => {
  test('follows the parent chain', () => {
    expect(tableIsParent(1, { id: 4, parentId: 3 }, byId)).toBe(true);
    expect(tableIsParent(2, { id: 4, parentId: 3 }, byId)).toBe(true);
    expect(tableIsParent(4, { id: 4, parentId: 3 }, byId)).toBe(false);
    expect(tableIsParent(1, { id: 1 }, byId)).toBe(false);
  });

  test('a cycle does not loop forever', () => {
    const cyclic: Record<number, TableLink> = {
      5: { id: 5, parentId: 6 },
      6: { id: 6, parentId: 5 },
    };
    expect(tableIsParent(7, cyclic[5], (id) => cyclic[id])).toBe(false);
  });
});

describe('rootTableId', () => {
  test('walks up to the root', () => {
    expect(rootTableId(4, byId)).toBe(1);
    expect(rootTableId(1, byId)).toBe(1);
    expect(rootTableId(99, byId)).toBe(99);
  });
});

describe('nextParentId', () => {
  test('clearing the parent always wins', () => {
    expect(
      nextParentId({ tableId: 1, newParentId: null, currentParentId: 3, parentExists: true, byId }),
    ).toBeNull();
  });

  test('a missing parent keeps the current one', () => {
    expect(
      nextParentId({ tableId: 4, newParentId: 99, currentParentId: 3, parentExists: false, byId }),
    ).toBe(3);
  });

  test('a valid parent is stored', () => {
    expect(
      nextParentId({ tableId: 4, newParentId: 1, currentParentId: 3, parentExists: true, byId }),
    ).toBe(1);
  });

  test('self-parenting and cycles are reverted', () => {
    expect(
      nextParentId({ tableId: 1, newParentId: 1, currentParentId: null, parentExists: true, byId }),
    ).toBeNull();
    // 1 under 4 would close the 1 -> 2 -> 3 -> 4 chain.
    expect(
      nextParentId({ tableId: 1, newParentId: 4, currentParentId: null, parentExists: true, byId }),
    ).toBeNull();
  });
});

describe('display name and name', () => {
  test('floor name, table number', () => {
    expect(computeDisplayName('Main Floor', 5)).toBe('Main Floor, 5');
    expect(computeDisplayName(null, 5)).toBe(', 5');
  });

  test('table name is the number as a string', () => {
    expect(tableName(5)).toBe('5');
  });
});
