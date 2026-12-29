import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const industryRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Manufacturing' },
  fullName: { en_US: 'Manufacturing / All' },
  active: true,
  ...overrides,
});

// Odoo 20: res.partner.industry reads through the generic model surface.
describe('res.partner.industry adapter', () => {
  test('read projects translated name fields', async () => {
    const prisma = prismaWith({ partnerIndustry: { findMany: async () => [industryRow()] } });
    expect(
      await callModel(prisma, {
        model: 'res.partner.industry',
        method: 'read',
        args: [[1], ['name', 'full_name', 'active']],
      }),
    ).toEqual([{ id: 1, name: 'Manufacturing', full_name: 'Manufacturing / All', active: true }]);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      partnerIndustry: {
        findMany: async () => [
          industryRow({ id: 1n, name: { en_US: 'Manufacturing' } }),
          industryRow({ id: 2n, name: { en_US: 'Services' }, fullName: { en_US: 'Services' } }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'res.partner.industry',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Services']], fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'Services' }]);
  });

  test('name_search returns id/name pairs for the autocomplete', async () => {
    const prisma = prismaWith({
      partnerIndustry: {
        findMany: async () => [
          industryRow({ id: 1n, name: { en_US: 'Manufacturing' } }),
          industryRow({ id: 2n, name: { en_US: 'Services' } }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'res.partner.industry',
        method: 'name_search',
        args: [],
        kwargs: { name: 'serv' },
      }),
    ).toEqual([[2, 'Services']]);
  });
});
