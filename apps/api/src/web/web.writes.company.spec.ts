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

const companyRow = (overrides: Record<string, unknown> = {}) => ({
  id: 2n,
  name: 'Acme',
  active: true,
  sequence: 10,
  currency: { id: 1n, code: 'USD' },
  partner: { id: 9n, name: 'Acme', country: null },
  parent: null,
  children: [],
  email: null,
  phone: null,
  ...overrides,
});

describe('res.company writes', () => {
  test('create maps company fields', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      company: {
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
          model: 'res.company',
          method: 'create',
          args: [{ name: 'Acme', currency_id: [1, 'USD'], active: true }],
        },
        sessionUser,
      ),
    ).toBe(2);
    expect(created).toEqual({ active: true, sequence: 10, name: 'Acme', currencyId: 1n });
  });

  test('web_save updates and returns projection', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      company: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updated = args.data;
          return { count: 1 };
        },
        findMany: async () => [companyRow({ name: 'Acme Updated', phone: '123' })],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.company',
          method: 'web_save',
          args: [[2], { name: 'Acme Updated', phone: '123' }],
          kwargs: { specification: { name: {}, phone: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 2, name: 'Acme Updated', phone: '123' }]);
    expect(updated).toEqual({ name: 'Acme Updated', phone: '123' });
  });
});
