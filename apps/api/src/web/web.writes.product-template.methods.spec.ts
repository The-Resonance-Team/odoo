import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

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
const templateRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: { en_US: 'Pedal Bin', vi_VN: 'Thùng rác' },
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

describe('product.template write methods', () => {
  test('web_save on empty ids creates and projects the resolved translated name', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      productTemplate: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 5n };
        },
        findMany: async () => [templateRow()],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'product.template',
          method: 'web_save',
          args: [[], { name: 'Pedal Bin' }],
          kwargs: { specification: { name: {}, display_name: {}, list_price: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, name: 'Pedal Bin', display_name: 'Pedal Bin', list_price: 15 }]);
    expect(created?.name).toEqual({ en_US: 'Pedal Bin' });
  });

  test('web_save on ids writes and projects in the same transaction', async () => {
    let update: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      productTemplate: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          update = args.data;
          return { count: 1 };
        },
        findMany: async () => [templateRow({ listPrice: 22.5, name: { en_US: 'Updated' } })],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'product.template',
          method: 'web_save',
          args: [[5], { name: 'Updated', list_price: 22.5 }],
          kwargs: { specification: { name: {}, list_price: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, name: 'Updated', list_price: 22.5 }]);
    expect(update).toEqual({ name: { en_US: 'Updated' }, listPrice: 22.5 });
  });

  test('copy duplicates the template through writable fields and wraps its name', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      productTemplate: {
        findMany: async () => [templateRow({ id: 5n, name: { en_US: 'Pedal Bin' } })],
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 99n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'copy', args: [[5]] },
        sessionUser,
      ),
    ).toBe(99);
    expect(created).toEqual({
      type: 'consu',
      active: true,
      saleOk: true,
      purchaseOk: true,
      listPrice: 15,
      serviceTracking: 'no',
      baseUnitCount: 0,
      name: { en_US: 'Pedal Bin' },
      defaultCode: 'E-COM10',
      barcode: '123456789',
      categId: 1n,
      uomId: 2n,
      companyId: 3n,
    });
  });

  test('default_get returns Odoo field defaults including the resolved UoM', async () => {
    expect(
      await callModel(
        writePrisma(),
        {
          model: 'product.template',
          method: 'default_get',
          args: [
            [
              'name',
              'type',
              'active',
              'list_price',
              'sale_ok',
              'purchase_ok',
              'uom_id',
              'company_id',
            ],
          ],
        },
        sessionUser,
      ),
    ).toEqual({
      name: false,
      type: 'consu',
      active: true,
      list_price: 1,
      sale_ok: true,
      purchase_ok: true,
      uom_id: 1,
      company_id: false,
    });
  });

  test('default_get returns uom_id false when the reference UoM is absent', async () => {
    const prisma = writePrisma({
      externalIdentifier: { findMany: async () => [], findUnique: async () => null },
    });
    expect(
      await callModel(prisma, {
        model: 'product.template',
        method: 'default_get',
        args: [['uom_id']],
      }),
    ).toEqual({ uom_id: false });
  });

  test('onchange echoes sanitized Odoo-shaped values including translated name and float', async () => {
    expect(
      await callModel(
        writePrisma(),
        {
          model: 'product.template',
          method: 'onchange',
          args: [[], { name: 'Desk', list_price: 42.5, type: 'service', uom_id: 2 }, ['name']],
        },
        sessionUser,
      ),
    ).toEqual({
      value: { name: 'Desk', list_price: 42.5, type: 'service', uom_id: 2 },
      warning: false,
    });
  });

  test('name_create, action_archive, action_unarchive, toggle_active and unlink use the generic engine', async () => {
    const updates: Record<string, unknown>[] = [];
    let deleted: unknown;
    const prisma = writePrisma({
      productTemplate: {
        create: async () => ({ id: 5n }),
        findMany: async () => [templateRow()],
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updates.push(args.data);
          return { count: 1 };
        },
        deleteMany: async (args: { where: unknown }) => {
          deleted = args.where;
          return { count: 1 };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'name_create', args: ['Pedal Bin'] },
        sessionUser,
      ),
    ).toEqual([5, 'Pedal Bin']);
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'action_archive', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'action_unarchive', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'toggle_active', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'product.template', method: 'web_unlink', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(updates).toEqual([{ active: false }, { active: true }, { active: false }]);
    expect(deleted).toEqual({ id: { in: [5n] } });
  });

  test('write requires an authenticated non-public session', async () => {
    await expect(
      callModel(writePrisma(), {
        model: 'product.template',
        method: 'write',
        args: [[5], { active: false }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const publicPrisma = writePrisma({
      userRole: { findMany: async () => [{ roleId: 1n }] },
      externalIdentifier: {
        findMany: async () => [{ name: 'group_public', recordId: 1n }],
      },
    });
    await expect(
      callModel(
        publicPrisma,
        { model: 'product.template', method: 'write', args: [[5], { active: false }] },
        sessionUser,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
