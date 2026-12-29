import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const addonRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: 'sale_management',
  shortdesc: { en_US: 'Sales' },
  summary: { en_US: 'From quotations to invoices' },
  description: { en_US: 'Manage sales quotations and orders' },
  author: 'Odoo S.A.',
  maintainer: null,
  contributors: null,
  website: 'https://www.odoo.com/app/sales',
  url: null,
  latestVersion: '20.0.1.0.0',
  publishedVersion: '20.0.1.0.0',
  state: 'installed',
  category: { id: 3n, name: { en_US: 'Sales/Sales' } },
  application: true,
  demo: false,
  sequence: 10,
  autoInstall: false,
  license: 'LGPL-3',
  toBuy: false,
  icon: '/base/static/description/icon.png',
  ...overrides,
});

// Odoo 20: ir.module.module reads through the generic model surface.
describe('ir.module.module adapter', () => {
  test('read projects the module fields with Odoo names', async () => {
    const prisma = prismaWith({ addon: { findMany: async () => [addonRow()] } });
    expect(
      await callModel(prisma, {
        model: 'ir.module.module',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'display_name',
            'shortdesc',
            'summary',
            'state',
            'category_id',
            'application',
            'latest_version',
            'website',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'sale_management',
        display_name: 'Sales',
        shortdesc: 'Sales',
        summary: 'From quotations to invoices',
        state: 'installed',
        category_id: [3, 'Sales/Sales'],
        application: true,
        latest_version: '20.0.1.0.0',
        website: 'https://www.odoo.com/app/sales',
      },
    ]);
  });

  test('display_name falls back to the technical name when shortdesc is missing', async () => {
    const prisma = prismaWith({
      addon: { findMany: async () => [addonRow({ shortdesc: null, category: null })] },
    });
    const records = (await callModel(prisma, {
      model: 'ir.module.module',
      method: 'read',
      args: [[7], ['name', 'display_name', 'shortdesc', 'category_id']],
    })) as Record<string, unknown>[];
    expect(records[0]?.name).toBe('sale_management');
    expect(records[0]?.display_name).toBe('sale_management');
    expect(records[0]?.shortdesc).toBe('sale_management');
    expect(records[0]?.category_id).toBe(false);
  });

  test('search_read filters by name and projects fields', async () => {
    const prisma = prismaWith({
      addon: {
        findMany: async () => [
          addonRow({ id: 7n, name: 'sale_management', shortdesc: { en_US: 'Sales' } }),
          addonRow({
            id: 8n,
            name: 'purchase',
            shortdesc: { en_US: 'Purchase' },
            application: true,
            sequence: 20,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'ir.module.module',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'purchase']], fields: ['name', 'shortdesc'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 8, name: 'purchase', shortdesc: 'Purchase' }]);
  });
});
