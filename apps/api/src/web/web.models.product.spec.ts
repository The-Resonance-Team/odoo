import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const categoryRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'All' },
  parentId: null,
  parentPath: '1/',
  parent: null,
  company: null,
  ...overrides,
});

const productRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  defaultCode: 'E-COM10',
  barcode: '123456789',
  active: true,
  listPrice: 20,
  template: {
    id: 5n,
    name: { en_US: 'Pedal Bin' },
    type: 'consu',
    listPrice: 15,
    defaultCode: 'TPL-1',
    category: { id: 1n, name: { en_US: 'All' } },
    uom: { id: 2n, name: { en_US: 'Units' } },
    company: { id: 3n, name: 'My Company' },
  },
  ...overrides,
});

// Odoo 20: product.category / product.product reads through the generic model surface.
describe('product.category and product.product adapters', () => {
  test('product.category read resolves complete_name from the parent chain', async () => {
    const rows = [
      categoryRow({ id: 1n, name: { en_US: 'All' }, parentPath: '1/' }),
      categoryRow({
        id: 2n,
        name: { en_US: 'Saleable' },
        parentId: 1n,
        parentPath: '1/2/',
        parent: { id: 1n, name: { en_US: 'All' } },
      }),
    ];
    const prisma = prismaWith({
      productCategory: {
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.parentPath !== undefined ? [rows[1]] : rows,
      },
    });
    expect(
      await callModel(prisma, {
        model: 'product.category',
        method: 'read',
        args: [[2], ['name', 'display_name', 'complete_name', 'parent_id']],
      }),
    ).toEqual([
      {
        id: 2,
        name: 'Saleable',
        display_name: 'All / Saleable',
        complete_name: 'All / Saleable',
        parent_id: [1, 'All'],
      },
    ]);
  });

  test('product.category name_search matches by name', async () => {
    const rows = [
      categoryRow({ id: 1n, name: { en_US: 'All' }, parentPath: '1/' }),
      categoryRow({
        id: 2n,
        name: { en_US: 'Saleable' },
        parentId: 1n,
        parentPath: '1/2/',
        parent: { id: 1n, name: { en_US: 'All' } },
      }),
    ];
    const prisma = prismaWith({
      productCategory: {
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.parentPath !== undefined ? rows : rows,
      },
    });
    expect(
      await callModel(prisma, {
        model: 'product.category',
        method: 'name_search',
        args: [],
        kwargs: { name: 'sale' },
      }),
    ).toEqual([[2, 'Saleable']]);
  });

  test('product.product read projects template-backed fields and simplified display_name', async () => {
    const prisma = prismaWith({ productVariant: { findMany: async () => [productRow()] } });
    expect(
      await callModel(prisma, {
        model: 'product.product',
        method: 'read',
        args: [
          [10],
          [
            'name',
            'display_name',
            'default_code',
            'barcode',
            'active',
            'product_tmpl_id',
            'list_price',
            'type',
            'categ_id',
            'uom_id',
            'company_id',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Pedal Bin',
        display_name: '[E-COM10] Pedal Bin',
        default_code: 'E-COM10',
        barcode: '123456789',
        active: true,
        product_tmpl_id: [5, 'Pedal Bin'],
        list_price: 20,
        type: 'consu',
        categ_id: [1, 'All'],
        uom_id: [2, 'Units'],
        company_id: [3, 'My Company'],
      },
    ]);
  });

  test('product.product search_read filters by domain', async () => {
    const prisma = prismaWith({
      productVariant: {
        findMany: async () => [
          productRow(),
          productRow({
            id: 11n,
            defaultCode: 'SRV-1',
            barcode: false,
            listPrice: 0,
            template: {
              ...productRow().template,
              id: 6n,
              name: { en_US: 'Service' },
              type: 'service',
              defaultCode: 'SRV-1',
            },
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'product.product',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['type', '=', 'service']], fields: ['name', 'type'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, name: 'Service', type: 'service' }]);
  });

  test('product.product is read-only in the rewrite model API', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'product.product',
        method: 'write',
        args: [[10], { default_code: 'X' }],
      }),
    ).rejects.toThrow('product.product is read-only in the rewrite model API');
  });
});
