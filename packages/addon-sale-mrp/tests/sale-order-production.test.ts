import { describe, expect, test } from 'bun:test';

import { computeMrpProductionCount, selectFirstLevelProductionIds } from '../index';
import type { SaleProductionFields } from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order.py:15-25.

const production = (
  overrides: Partial<SaleProductionFields> & Pick<SaleProductionFields, 'id'>,
): SaleProductionFields => ({
  productionGroupParentIds: [],
  pickingTypeActive: true,
  ...overrides,
});

describe('selectFirstLevelProductionIds (_compute_mrp_production_ids)', () => {
  test('keeps only first-level productions of an active operation type', () => {
    const productions = [
      production({ id: 1n }),
      production({ id: 2n, productionGroupParentIds: [9n] }),
      production({ id: 3n, pickingTypeActive: false }),
    ];
    expect(selectFirstLevelProductionIds(productions)).toEqual([1n]);
    expect(computeMrpProductionCount(productions)).toBe(1);
  });

  test('no production gives an empty link', () => {
    expect(selectFirstLevelProductionIds([])).toEqual([]);
  });
});
