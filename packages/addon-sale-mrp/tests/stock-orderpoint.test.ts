import { describe, expect, test } from 'bun:test';

import { addDraftMoQuantityInProgress } from '../index';
import type { DraftManufacturingOrder, OrderpointRef } from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/stock_orderpoint.py:4-21
// (_quantity_in_progress).

const orderpoints: OrderpointRef[] = [
  { id: 1n, productId: 100n, locationId: 10n },
  { id: 2n, productId: 200n, locationId: 20n },
];

const mo = (
  overrides: Partial<DraftManufacturingOrder> &
    Pick<DraftManufacturingOrder, 'productId' | 'locationDestId'>,
): DraftManufacturingOrder => ({
  productQty: 1,
  saleLineId: 1n,
  state: 'draft',
  ...overrides,
});

describe('addDraftMoQuantityInProgress (_quantity_in_progress)', () => {
  test('draft MOs from a sale line add to the matching product and location', () => {
    const result = addDraftMoQuantityInProgress(new Map([[1n, 5]]), orderpoints, [
      mo({ productId: 100n, locationDestId: 10n, productQty: 3 }),
      mo({ productId: 100n, locationDestId: 10n, productQty: 2 }),
      mo({ productId: 200n, locationDestId: 20n, productQty: 4 }),
    ]);
    expect(result.get(1n)).toBe(10);
    expect(result.get(2n)).toBe(4);
  });

  test('MOs without a sale line, not draft, or at another location add nothing', () => {
    const result = addDraftMoQuantityInProgress(new Map(), orderpoints, [
      mo({ productId: 100n, locationDestId: 10n, saleLineId: null }),
      mo({ productId: 100n, locationDestId: 10n, state: 'confirmed' }),
      mo({ productId: 200n, locationDestId: 21n }),
    ]);
    expect(result.size).toBe(0);
  });

  test('an orderpoint with no production keeps its base quantity', () => {
    const result = addDraftMoQuantityInProgress(new Map([[1n, 5]]), orderpoints, []);
    expect(result.get(1n)).toBe(5);
  });
});
