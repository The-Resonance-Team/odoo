import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const uomRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Units' },
  sequence: 10,
  relativeFactor: 1,
  factor: 1,
  active: true,
  relativeUnitId: null,
  relativeUnit: null,
  relatedUnits: [],
  ...overrides,
});

// Odoo 20: uom.uom reads through the generic model surface.
describe('uom.uom adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({
      unitOfMeasure: {
        findMany: async () => [
          uomRow({
            id: 5n,
            name: { en_US: 'Dozens' },
            sequence: 20,
            relativeFactor: 12,
            factor: 12,
            relativeUnitId: 1n,
            relativeUnit: { id: 1n, name: { en_US: 'Units' } },
            relatedUnits: [{ id: 6n }],
          }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'uom.uom',
        method: 'read',
        args: [
          [5],
          [
            'name',
            'display_name',
            'sequence',
            'relative_factor',
            'factor',
            'relative_uom_id',
            'related_uom_ids',
            'active',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 5,
        name: 'Dozens',
        display_name: 'Dozens',
        sequence: 20,
        relative_factor: 12,
        factor: 12,
        relative_uom_id: [1, 'Units'],
        related_uom_ids: [6],
        active: true,
      },
    ]);
  });

  test('a reference unit of false is preserved for a root unit', async () => {
    const prisma = prismaWith({ unitOfMeasure: { findMany: async () => [uomRow()] } });
    const records = (await callModel(prisma, {
      model: 'uom.uom',
      method: 'read',
      args: [[1], ['name', 'relative_uom_id', 'factor']],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 1,
      name: 'Units',
      relative_uom_id: false,
      factor: 1,
    });
  });

  test('search_read filters by name and projects fields', async () => {
    const prisma = prismaWith({
      unitOfMeasure: {
        findMany: async () => [
          uomRow({ id: 1n, name: { en_US: 'Units' } }),
          uomRow({ id: 5n, name: { en_US: 'Dozens' } }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'uom.uom',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Dozens']], fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 5, name: 'Dozens' }]);
  });

  test('name_search returns id/name pairs for the autocomplete', async () => {
    const prisma = prismaWith({
      unitOfMeasure: {
        findMany: async () => [
          uomRow({ id: 1n, name: { en_US: 'Units' } }),
          uomRow({ id: 5n, name: { en_US: 'Dozens' } }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'uom.uom',
        method: 'name_search',
        args: [],
        kwargs: { name: 'doz' },
      }),
    ).toEqual([[5, 'Dozens']]);
  });
});
