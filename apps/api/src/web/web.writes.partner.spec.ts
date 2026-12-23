import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;

/** A PrismaService over a fake client with no access groups and a passthrough transaction. */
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

/** One Partner row as the read surface's load selects it. */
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
  email: null,
  phone: null,
  street: null,
  street2: null,
  postalCode: null,
  city: null,
  country: null,
  region: null,
  taxIdentifier: null,
  website: null,
  jobTitle: null,
  language: null,
  timezone: null,
  color: null,
  ...overrides,
});

/** One row as the stored-compute hook reads it. */
const computeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  parentId: null,
  parent: null,
  ...overrides,
});

describe('res.partner writes', () => {
  test('create maps partner fields and maintains the stored computes', async () => {
    let created: Record<string, unknown> | undefined;
    const updates: unknown[] = [];
    const prisma = writePrisma({
      partner: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 5n };
        },
        findMany: async () => [computeRow({ name: 'Acme' })],
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'create',
          args: [
            {
              name: 'Acme',
              is_company: true,
              country_id: [3, 'Vietnam'],
              zip: '1000',
              parent_id: false,
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(5);
    expect(created).toEqual({
      type: 'contact',
      active: true,
      isCompany: true,
      color: 0,
      name: 'Acme',
      countryId: 3n,
      postalCode: '1000',
      parentId: null,
    });
    expect(updates).toEqual([
      { where: { id: 5n }, data: { completeName: 'Acme', commercialPartnerId: 5n } },
    ]);
  });

  test('write converts values and follows the parent for the stored computes', async () => {
    const updates: unknown[] = [];
    const prisma = writePrisma({
      partner: {
        updateMany: async () => ({ count: 1 }),
        findMany: async () => [
          computeRow({
            id: 6n,
            name: 'Bob',
            parentId: 5n,
            parent: { id: 5n, name: 'Acme', completeName: 'Acme', commercialPartnerId: 5n },
          }),
        ],
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'write',
          args: [[6], { city: 'Hanoi', state_id: [4, 'Hanoi'], active: false }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(updates).toEqual([
      { where: { id: 6n }, data: { completeName: 'Acme / Bob', commercialPartnerId: 5n } },
    ]);
  });

  test('name_create creates by name and returns the display name', async () => {
    const prisma = writePrisma({
      partner: {
        create: async () => ({ id: 5n }),
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined ? [partnerRow()] : [computeRow()],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'res.partner', method: 'name_create', args: ['Alice'] },
        sessionUser,
      ),
    ).toEqual([5, 'Alice']);
  });

  test('web_save on empty ids creates and returns the web_read projection', async () => {
    const prisma = writePrisma({
      partner: {
        create: async () => ({ id: 5n }),
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined ? [partnerRow()] : [computeRow()],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [[], { name: 'Alice' }],
          kwargs: { specification: { name: {}, email: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, name: 'Alice', email: false }]);
  });

  test('web_save on ids writes and returns the projection', async () => {
    const prisma = writePrisma({
      partner: {
        updateMany: async () => ({ count: 1 }),
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined
            ? [partnerRow({ city: 'Hanoi' })]
            : [computeRow()],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [[5], { city: 'Hanoi' }],
          kwargs: { specification: { city: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, city: 'Hanoi' }]);
  });

  test('web_unlink deletes the partner ids', async () => {
    let where: unknown;
    const prisma = writePrisma({
      partner: {
        deleteMany: async (args: { where: unknown }) => {
          where = args.where;
          return { count: 1 };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'res.partner', method: 'web_unlink', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(where).toEqual({ id: { in: [5n] } });
  });
});
