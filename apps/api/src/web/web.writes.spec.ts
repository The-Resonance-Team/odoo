import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { prismaWith } from './web.spec-support';
import { create, nameCreate, unlink, webSave, write } from './web.writes';

import type { FieldMap } from './web.fields';
import type { ModelDescriptor } from './web.models';
import type { ModelWrites } from './web.writes';

const sessionUser = 7n;

const itemFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Name', required: true },
  active: { type: 'boolean', string: 'Active' },
  rank: { type: 'integer', string: 'Rank' },
  kind: {
    type: 'selection',
    string: 'Kind',
    selection: [
      ['a', 'A'],
      ['b', 'B'],
    ],
  },
  owner_id: { type: 'many2one', string: 'Owner', relation: 'res.partner' },
  line_ids: { type: 'one2many', string: 'Lines', relation: 'test.line' },
  display_name: { type: 'char', string: 'Display Name' },
};

const itemWrites: ModelWrites = {
  prismaModel: 'item',
  columns: { name: 'name', active: 'active', rank: 'rank', kind: 'kind' },
  many2one: { owner_id: 'ownerId' },
  defaults: { active: true },
};

const itemModel: ModelDescriptor = {
  model: 'test.item',
  order: 'id',
  fields: itemFields,
  writes: itemWrites,
  async load(_prisma: PrismaService, ids?: readonly bigint[]) {
    const records = new Map<bigint, Record<string, unknown>>();
    for (const id of ids ?? []) {
      records.set(id, { id: Number(id), name: `Item ${id}`, display_name: `Item ${id}` });
    }
    return records;
  },
};

/** A PrismaService over a fake client with empty access groups and a passthrough transaction. */
function writePrisma(overrides: Record<string, unknown> = {}): PrismaService {
  const client: Record<string, unknown> = {
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [] },
    ...overrides,
  };
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
  return prismaWith(client);
}

/** The access mocks of a session user who is a member of one base group. */
function memberOf(name: string, id: bigint): Record<string, unknown> {
  return {
    userRole: { findMany: async () => [{ roleId: id }] },
    externalIdentifier: { findMany: async () => [{ name, recordId: id }] },
  };
}

const adminModel: ModelDescriptor = {
  ...itemModel,
  writes: { ...itemWrites, policy: 'admin' },
};

describe('write value conversion', () => {
  test('scalar and many2one values map to Prisma columns', async () => {
    let data: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      item: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          data = args.data;
          return { count: 1 };
        },
      },
    });
    expect(
      await write(
        prisma,
        itemModel,
        [3, 4],
        { name: 'A', active: false, rank: 2, kind: 'b', owner_id: [8, 'Bob'] },
        sessionUser,
      ),
    ).toBe(true);
    expect(data).toEqual({ name: 'A', active: false, rank: 2, kind: 'b', ownerId: 8n });
  });

  test('a many2one false clears the foreign key', async () => {
    let data: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      item: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          data = args.data;
          return { count: 1 };
        },
      },
    });
    await write(prisma, itemModel, [3], { owner_id: false }, sessionUser);
    expect(data).toEqual({ ownerId: null });
  });
});

describe('write validation', () => {
  test('an unknown field is a 400', async () => {
    await expect(write(writePrisma(), itemModel, [3], { nope: 1 }, sessionUser)).rejects.toThrow(
      'has no field nope',
    );
  });

  test('a known but non-writable field is a 400', async () => {
    await expect(
      write(writePrisma(), itemModel, [3], { display_name: 'X' }, sessionUser),
    ).rejects.toThrow('not writable');
  });

  test.each([
    ['name', 5, 'expects a string'],
    ['active', 'yes', 'expects a boolean'],
    ['rank', 1.5, 'expects an integer'],
    ['kind', 'z', 'is not one of'],
    ['owner_id', '8', 'expects an id'],
  ])('a bad %s value is a 400', async (field, value, message) => {
    await expect(
      write(writePrisma(), itemModel, [3], { [field]: value }, sessionUser),
    ).rejects.toThrow(message);
  });

  test('empty x2many command list is accepted as a no-op', async () => {
    let called = false;
    const prisma = writePrisma({
      item: {
        updateMany: async () => {
          called = true;
          return { count: 1 };
        },
      },
    });
    // empty command list: nothing to apply, no relation side effects
    await expect(write(prisma, itemModel, [3], { line_ids: [] }, sessionUser)).resolves.toBe(true);
    expect(called).toBe(false);
  });

  test('x2many command values are validated and rejected when they need relation metadata', async () => {
    await expect(
      write(writePrisma(), itemModel, [3], { line_ids: [[4, 1, 0]] }, sessionUser),
    ).rejects.toThrow('requires relation-table metadata');
  });

  test('malformed x2many command is a 400', async () => {
    await expect(
      write(writePrisma(), itemModel, [3], { line_ids: [[9, 0, 0]] }, sessionUser),
    ).rejects.toThrow('unknown x2many command opcode 9');
  });

  test('a required field must be present on create', async () => {
    await expect(create(writePrisma(), itemModel, { active: true }, sessionUser)).rejects.toThrow(
      'test.item.name is required',
    );
  });
});

describe('write access', () => {
  test('no session is forbidden', async () => {
    await expect(write(prismaWith({}), itemModel, [1], { name: 'A' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  test('the public user is forbidden', async () => {
    const prisma = writePrisma(memberOf('group_public', 1n));
    await expect(write(prisma, itemModel, [1], { name: 'A' }, sessionUser)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  test('a non-admin cannot write an admin-policy model', async () => {
    await expect(
      write(writePrisma(), adminModel, [1], { name: 'A' }, sessionUser),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('an admin can write an admin-policy model', async () => {
    const prisma = writePrisma({
      ...memberOf('group_erp_manager', 6n),
      item: { updateMany: async () => ({ count: 1 }) },
    });
    expect(await write(prisma, adminModel, [1], { name: 'A' }, sessionUser)).toBe(true);
  });
});

describe('generic write methods', () => {
  test('create applies the defaults and returns the new id', async () => {
    let data: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      item: {
        create: async (args: { data: Record<string, unknown> }) => {
          data = args.data;
          return { id: 5n };
        },
      },
    });
    expect(await create(prisma, itemModel, [{ name: 'A' }], sessionUser)).toBe(5);
    expect(data).toEqual({ active: true, name: 'A' });
  });

  test('unlink deletes the ids and returns true', async () => {
    let where: unknown;
    const prisma = writePrisma({
      item: {
        deleteMany: async (args: { where: unknown }) => {
          where = args.where;
          return { count: 2 };
        },
      },
    });
    expect(await unlink(prisma, itemModel, [3, 4], sessionUser)).toBe(true);
    expect(where).toEqual({ id: { in: [3n, 4n] } });
  });

  test('name_create returns the id and the display name', async () => {
    const prisma = writePrisma({ item: { create: async () => ({ id: 5n }) } });
    expect(await nameCreate(prisma, itemModel, 'A', sessionUser)).toEqual([5, 'Item 5']);
  });

  test('web_save creates when ids is empty', async () => {
    const prisma = writePrisma({ item: { create: async () => ({ id: 9n }) } });
    expect(await webSave(prisma, itemModel, [], { name: 'A' }, { name: {} }, sessionUser)).toEqual([
      { id: 9, name: 'Item 9' },
    ]);
  });

  test('web_save writes when ids is given and reads them back', async () => {
    let data: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      item: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          data = args.data;
          return { count: 1 };
        },
      },
    });
    expect(await webSave(prisma, itemModel, [3], { name: 'B' }, { name: {} }, sessionUser)).toEqual(
      [{ id: 3, name: 'Item 3' }],
    );
    expect(data).toEqual({ name: 'B' });
  });
});
