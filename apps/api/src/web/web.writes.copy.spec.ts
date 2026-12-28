import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;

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

const partnerRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  completeName: 'Alice',
  type: 'contact',
  isCompany: false,
  active: true,
  parentId: null,
  parent: null,
  commercialPartner: null,
  company: null,
  email: 'alice@example.com',
  phone: '555',
  street: 'Main',
  street2: null,
  postalCode: '1000',
  city: 'Hanoi',
  country: { id: 3n, name: 'Vietnam' },
  region: { id: 4n, name: 'Hanoi' },
  taxIdentifier: 'VAT1',
  website: 'https://a.test',
  jobTitle: 'Dev',
  language: 'en_US',
  timezone: 'UTC',
  color: 2,
  ...overrides,
});

const computeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  parentId: null,
  parent: null,
  ...overrides,
});

describe('copy', () => {
  test('copies a partner through writable fields only and returns new id', async () => {
    let created: Record<string, unknown> | undefined;
    const updates: unknown[] = [];
    const prisma = writePrisma({
      partner: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 99n };
        },
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined
            ? [partnerRow()]
            : [computeRow({ id: 99n, name: 'Alice' })],
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    });

    expect(
      await callModel(prisma, { model: 'res.partner', method: 'copy', args: [[5]] }, sessionUser),
    ).toBe(99);

    // only writable columns/m2o fields, no id/display_name/complete_name/commercial_partner_id
    expect(created).toEqual({
      type: 'contact',
      active: true,
      isCompany: false,
      color: 2,
      name: 'Alice',
      email: 'alice@example.com',
      phone: '555',
      street: 'Main',
      postalCode: '1000',
      city: 'Hanoi',
      taxIdentifier: 'VAT1',
      website: 'https://a.test',
      jobTitle: 'Dev',
      language: 'en_US',
      timezone: 'UTC',
      countryId: 3n,
      regionId: 4n,
      parentId: null,
      companyId: null,
    });
    // afterCreate recompute ran for the new record
    expect(updates).toEqual([
      { where: { id: 99n }, data: { completeName: 'Alice', commercialPartnerId: 99n } },
    ]);
  });

  test('copy applies default overrides', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      partner: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 100n };
        },
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined
            ? [partnerRow()]
            : [computeRow({ id: 100n, name: 'Alice Copy' })],
        update: async () => ({}),
      },
    });

    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'copy',
          args: [[5], { name: 'Alice Copy', country_id: false }],
        },
        sessionUser,
      ),
    ).toBe(100);

    expect(created?.name).toBe('Alice Copy');
    expect(created?.countryId).toBeNull();
    // copied field still present
    expect(created?.phone).toBe('555');
  });

  test('copy rejects unknown source record', async () => {
    const prisma = writePrisma({
      partner: {
        findMany: async () => [],
      },
    });
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'copy', args: [[5]] }, sessionUser),
    ).rejects.toThrow('not found');
  });

  test('copy skips x2many and non-writable fields (generic)', async () => {
    const { copy } = await import('./web.writes');
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      item: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 77n };
        },
      },
    });
    const descriptor = {
      model: 'test.item',
      order: 'id',
      fields: {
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
        tag_ids: { type: 'many2many', string: 'Tags', relation: 'test.tag' },
        display_name: { type: 'char', string: 'Display Name' },
        secret: { type: 'char', string: 'Secret' },
      },
      writes: {
        prismaModel: 'item',
        columns: { name: 'name', active: 'active', rank: 'rank', kind: 'kind' },
        many2one: { owner_id: 'ownerId' },
        defaults: { active: true },
      },
      async load() {
        return new Map([
          [
            5n,
            {
              id: 5,
              name: 'Src',
              active: true,
              rank: 3,
              kind: 'a',
              owner_id: [8, 'Bob'],
              line_ids: [1, 2, 3],
              tag_ids: [4],
              display_name: 'Src',
              secret: 'should-not-copy',
            },
          ],
        ]);
      },
    } as any;

    expect(await copy(prisma, descriptor, [5], undefined, sessionUser)).toBe(77);
    expect(created).toEqual({
      active: true,
      name: 'Src',
      rank: 3,
      kind: 'a',
      ownerId: 8n,
    });
    expect(created).not.toHaveProperty('line_ids');
    expect(created).not.toHaveProperty('tag_ids');
    expect(created).not.toHaveProperty('display_name');
    expect(created).not.toHaveProperty('secret');
    expect(created).not.toHaveProperty('id');
  });

  test('copy requires an authenticated session', async () => {
    const prisma = writePrisma({
      partner: { findMany: async () => [partnerRow()] },
    });
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'copy', args: [[5]] }),
    ).rejects.toThrow('write access requires an authenticated session');
  });
});
