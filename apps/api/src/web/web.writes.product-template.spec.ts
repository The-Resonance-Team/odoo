import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;

/** A PrismaService over fake delegates with no access groups and a passthrough transaction. */
function writePrisma(overrides: Record<string, unknown> = {}): PrismaService {
  const client: Record<string, unknown> = {
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: {
      findMany: async () => [],
      findUnique: async () => ({ modelName: 'uom.uom', recordId: 1n }),
    },
    ...overrides,
  };
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
  return prismaWith(client);
}

/** One ProductTemplate row as productTemplateModel.load selects it. */
describe('product.template writes', () => {
  test('create applies Odoo defaults, resolves the reference UoM and stores translated name as Json', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      productTemplate: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 5n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'product.template',
          method: 'create',
          args: [
            {
              name: 'Pedal Bin',
              default_code: 'E-COM10',
              list_price: 15.5,
              type: 'consu',
              categ_id: [1, 'All'],
              company_id: false,
              sale_ok: false,
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(5);
    expect(created).toEqual({
      type: 'consu',
      active: true,
      saleOk: false,
      purchaseOk: true,
      listPrice: 15.5,
      serviceTracking: 'no',
      baseUnitCount: 0,
      uomId: 1n,
      name: { en_US: 'Pedal Bin' },
      defaultCode: 'E-COM10',
      categId: 1n,
      companyId: null,
    });
    expect(resolveTranslatedText(created?.name)).toBe('Pedal Bin');
  });

  test('create rejects a missing reference UoM instead of inventing an id', async () => {
    const prisma = writePrisma({
      externalIdentifier: { findMany: async () => [], findUnique: async () => null },
    });
    await expect(
      callModel(
        prisma,
        { model: 'product.template', method: 'create', args: [{ name: 'Chair' }] },
        sessionUser,
      ),
    ).rejects.toThrow('uom.product_uom_unit reference UoM is not present');
  });

  test('create accepts an explicit uom_id without needing the reference UoM', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      externalIdentifier: { findMany: async () => [], findUnique: async () => null },
      productTemplate: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 5n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'product.template',
          method: 'create',
          args: [{ name: 'Chair', uom_id: [9, 'Units'] }],
        },
        sessionUser,
      ),
    ).toBe(5);
    expect(created?.uomId).toBe(9n);
    expect(created?.name).toEqual({ en_US: 'Chair' });
  });

  test('write maps all writable fields and wraps translated name', async () => {
    let update: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      productTemplate: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          update = args.data;
          return { count: 1 };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'product.template',
          method: 'write',
          args: [
            [5],
            {
              name: 'New Name',
              default_code: 'REF-2',
              barcode: '999',
              active: false,
              list_price: 0,
              type: 'service',
              categ_id: 4,
              uom_id: 7,
              company_id: [3, 'My Company'],
              sale_ok: false,
              purchase_ok: true,
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(update).toEqual({
      name: { en_US: 'New Name' },
      defaultCode: 'REF-2',
      barcode: '999',
      active: false,
      listPrice: 0,
      type: 'service',
      categId: 4n,
      uomId: 7n,
      companyId: 3n,
      saleOk: false,
      purchaseOk: true,
    });
  });

  test.each([
    [{ nope: 1 }, 'has no field nope'],
    [{ display_name: 'X' }, 'is not writable'],
    [{ name: 5 }, 'product.template.name expects a string'],
    [{ list_price: '15' }, 'product.template.list_price expects a finite number'],
    [{ list_price: NaN }, 'product.template.list_price expects a finite number'],
    [{ type: 'bogus' }, 'is not one of'],
    [{ active: 'yes' }, 'product.template.active expects a boolean'],
    [{ uom_id: '9' }, 'product.template.uom_id expects an id'],
    [{ uom_id: false }, 'product.template.uom_id is required'],
  ])('write rejects invalid values (%j)', async (values, message) => {
    const prisma = writePrisma();
    await expect(
      callModel(
        prisma,
        { model: 'product.template', method: 'write', args: [[5], values] },
        sessionUser,
      ),
    ).rejects.toThrow(message);
  });

  test('create requires name', async () => {
    await expect(
      callModel(
        writePrisma(),
        { model: 'product.template', method: 'create', args: [{ list_price: 10 }] },
        sessionUser,
      ),
    ).rejects.toThrow('product.template.name is required');
  });
});
