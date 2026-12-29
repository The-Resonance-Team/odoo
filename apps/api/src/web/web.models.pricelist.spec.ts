import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const pricelistRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Public Pricelist' },
  active: true,
  sequence: 16,
  currency: { id: 2n, code: 'USD' },
  company: { id: 3n, name: 'Acme' },
  countryGroups: [{ groupId: 10n }, { groupId: 11n }],
  items: [{ id: 100n }, { id: 101n }],
  ...overrides,
});

// Odoo 20: product.pricelist reads through the generic model surface.
describe('product.pricelist adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ productPricelist: { findMany: async () => [pricelistRow()] } });
    expect(
      await callModel(prisma, {
        model: 'product.pricelist',
        method: 'read',
        args: [[1], ['name', 'display_name', 'currency_id', 'company_id', 'active', 'sequence']],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'Public Pricelist',
        display_name: 'Public Pricelist (USD)',
        currency_id: [2, 'USD'],
        company_id: [3, 'Acme'],
        active: true,
        sequence: 16,
      },
    ]);
  });

  test('read exposes relation ids and falls back for missing relations', async () => {
    const prisma = prismaWith({
      productPricelist: {
        findMany: async () => [
          pricelistRow({
            id: 2n,
            name: { en_US: 'Sale' },
            company: null,
            currency: { id: 4n, code: 'VND' },
            countryGroups: [],
            items: [],
            active: null,
            sequence: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'product.pricelist',
      method: 'read',
      args: [
        [2],
        ['display_name', 'company_id', 'country_group_ids', 'item_ids', 'active', 'sequence'],
      ],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 2,
      display_name: 'Sale (VND)',
      company_id: false,
      country_group_ids: [],
      item_ids: [],
      active: true,
      sequence: 16,
    });
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      productPricelist: {
        findMany: async () => [
          pricelistRow({ id: 1n, name: { en_US: 'Public Pricelist' } }),
          pricelistRow({ id: 2n, name: { en_US: 'Wholesale' }, currency: { id: 2n, code: 'USD' } }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'product.pricelist',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Wholesale']], fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'Wholesale' }]);
  });
});
