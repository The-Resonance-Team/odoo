import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const templateRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: { en_US: 'Pedal Bin' },
  defaultCode: 'E-COM10',
  barcode: '123456789',
  active: true,
  listPrice: 15,
  type: 'consu',
  saleOk: true,
  purchaseOk: true,
  category: { id: 1n, name: { en_US: 'All' } },
  uom: { id: 2n, name: { en_US: 'Units' } },
  company: { id: 3n, name: 'My Company' },
  ...overrides,
});

// Odoo 20: product.template reads through the generic model surface.
describe('product.template adapter', () => {
  test('read projects template fields with Odoo names', async () => {
    const prisma = prismaWith({ productTemplate: { findMany: async () => [templateRow()] } });
    expect(
      await callModel(prisma, {
        model: 'product.template',
        method: 'read',
        args: [
          [5],
          [
            'name',
            'display_name',
            'default_code',
            'barcode',
            'active',
            'list_price',
            'type',
            'categ_id',
            'uom_id',
            'company_id',
            'sale_ok',
            'purchase_ok',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 5,
        name: 'Pedal Bin',
        display_name: 'Pedal Bin',
        default_code: 'E-COM10',
        barcode: '123456789',
        active: true,
        list_price: 15,
        type: 'consu',
        categ_id: [1, 'All'],
        uom_id: [2, 'Units'],
        company_id: [3, 'My Company'],
        sale_ok: true,
        purchase_ok: true,
      },
    ]);
  });

  test('search_read filters by domain', async () => {
    const prisma = prismaWith({
      productTemplate: {
        findMany: async () => [
          templateRow(),
          templateRow({
            id: 6n,
            name: { en_US: 'Consulting' },
            defaultCode: 'SRV-1',
            barcode: null,
            listPrice: 0,
            type: 'service',
            saleOk: true,
            purchaseOk: false,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'product.template',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['type', '=', 'service']], fields: ['name', 'type', 'purchase_ok'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 6, name: 'Consulting', type: 'service', purchase_ok: false }]);
  });

  test('product.template writes reject unknown fields', async () => {
    const client: Record<string, unknown> = {
      userRole: { findMany: async () => [] },
      roleInheritance: { findMany: async () => [] },
      externalIdentifier: { findMany: async () => [] },
    };
    client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
    await expect(
      callModel(
        prismaWith(client),
        {
          model: 'product.template',
          method: 'write',
          args: [[5], { nope: 'X' }],
        },
        7n,
      ),
    ).rejects.toThrow('product.template has no field nope');
  });
});
