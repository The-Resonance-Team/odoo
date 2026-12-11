import { describe, expect, test } from 'bun:test';

import {
  CATEGORY_UNLINK_MESSAGE,
  checkCategoryUnlink,
  computeCategoryEquipmentCount,
  computeCategoryFold,
  computeCategoryMaintenanceCounts,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.equipment.category at lines 28-66.

describe('computeCategoryFold (_compute_fold, :28-33)', () => {
  test('a category without equipment folds', () => {
    expect(computeCategoryFold(0)).toBe(true);
  });

  test('a category with equipment stays open', () => {
    expect(computeCategoryFold(2)).toBe(false);
  });
});

describe('computeCategoryEquipmentCount (_compute_equipment_count, :49-53)', () => {
  const counts = new Map<bigint, number>([[7n, 3]]);

  test('the read-group row is the count', () => {
    expect(computeCategoryEquipmentCount(7n, counts)).toBe(3);
  });

  test('a category without a row counts zero', () => {
    expect(computeCategoryEquipmentCount(9n, counts)).toBe(0);
  });
});

describe('computeCategoryMaintenanceCounts (_compute_maintenance_count, :55-60)', () => {
  const stateCounts = new Map<bigint, ReadonlyMap<string, number>>([
    [
      7n,
      new Map([
        ['normal', 2],
        ['changes_requested', 1],
        ['approved', 3],
        ['done', 4],
        ['cancelled', 5],
      ]),
    ],
  ]);

  test('open states are normal, changes requested and approved', () => {
    expect(computeCategoryMaintenanceCounts(7n, stateCounts)).toEqual({
      maintenanceOpenCount: 6,
      maintenanceCount: 15,
    });
  });

  test('a category without rows counts zero', () => {
    expect(computeCategoryMaintenanceCounts(9n, stateCounts)).toEqual({
      maintenanceOpenCount: 0,
      maintenanceCount: 0,
    });
  });
});

describe('checkCategoryUnlink (_unlink_except_contains_maintenance_requests, :62-66)', () => {
  test('linked equipment or requests block the unlink', () => {
    expect(checkCategoryUnlink({ equipmentCount: 1, maintenanceCount: 0 })).toBe(
      CATEGORY_UNLINK_MESSAGE,
    );
    expect(checkCategoryUnlink({ equipmentCount: 0, maintenanceCount: 1 })).toBe(
      CATEGORY_UNLINK_MESSAGE,
    );
  });

  test('an empty category unlinks', () => {
    expect(checkCategoryUnlink({ equipmentCount: 0, maintenanceCount: 0 })).toBeNull();
  });
});
