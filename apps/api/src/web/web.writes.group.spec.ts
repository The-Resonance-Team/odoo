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

const groupRow = (overrides: Record<string, unknown> = {}) => ({
  id: 2n,
  name: 'Sales / User',
  sequence: 10,
  privilegeId: null,
  privilege: null,
  implies: [],
  users: [],
  ...overrides,
});

describe('res.groups writes', () => {
  test('create maps group fields', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      role: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 2n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.groups',
          method: 'create',
          args: [{ name: 'Sales / User', sequence: 20 }],
        },
        sessionUser,
      ),
    ).toBe(2);
    expect(created).toEqual({ sequence: 20, name: 'Sales / User' });
  });

  test('write maps scalar and many2one fields', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      role: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updated = args.data;
          return { count: 1 };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.groups',
          method: 'write',
          args: [[2], { name: 'Sales / Manager', privilege_id: 5 }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(updated).toEqual({ name: 'Sales / Manager', privilegeId: 5n });
  });

  test('web_save updates and returns projection', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      role: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updated = args.data;
          return { count: 1 };
        },
        findMany: async () => [groupRow({ name: 'Sales / Manager', sequence: 20 })],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.groups',
          method: 'web_save',
          args: [[2], { name: 'Sales / Manager', sequence: 20 }],
          kwargs: { specification: { name: {}, sequence: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 2, name: 'Sales / Manager', sequence: 20 }]);
    expect(updated).toEqual({ name: 'Sales / Manager', sequence: 20 });
  });
});
