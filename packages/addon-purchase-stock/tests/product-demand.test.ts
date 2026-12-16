// Odoo 20 source: odoo-old/addons/purchase_stock/models/product.py
// (:108-135, :249-253). The cases are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import { computeMonthlyDemand, computeRoutesActions } from '../index';

import type { MonthlyDemandMove } from '../index';

describe('computeMonthlyDemand (_compute_monthly_demand, product.py:108-135)', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const move = (overrides: Partial<MonthlyDemandMove> = {}): MonthlyDemandMove => ({
    productId: 1n,
    productQty: 30,
    date: new Date('2026-06-01T00:00:00Z'),
    state: 'done',
    locationWarehouseId: 1n,
    locationDestUsage: 'customer',
    locationDestWarehouseId: null,
    forecastedLocationUsage: null,
    forecastedLocationWarehouseId: null,
    hasMoveDestIds: false,
    ...overrides,
  });

  test('demand moves in the window are summed and divided by the factor', () => {
    const result = computeMonthlyDemand({
      basedOn: '30_days',
      now,
      moves: [move(), move({ productQty: 6 })],
      productIds: [1n, 2n],
      warehouseId: null,
    });
    expect(result.get(1n)).toBe(36);
    expect(result.get(2n)).toBe(0);
  });

  test('out-of-window, non-demanding states and products are excluded', () => {
    const result = computeMonthlyDemand({
      basedOn: '30_days',
      now,
      moves: [
        move({ date: new Date('2026-01-01T00:00:00Z') }),
        move({ state: 'draft' }),
        move({ productId: 2n }),
      ],
      productIds: [1n],
      warehouseId: null,
    });
    expect(result.get(1n)).toBe(0);
  });
});

describe('computeRoutesActions (get_routes_actions, product.py:249-253)', () => {
  test('a product with a seller offers buy', () => {
    expect(computeRoutesActions({ currentActions: ['manufacture'], sellerIds: [1n] })).toEqual([
      'manufacture',
      'buy',
    ]);
    expect(computeRoutesActions({ currentActions: ['manufacture'], sellerIds: [] })).toEqual([
      'manufacture',
    ]);
  });
});
