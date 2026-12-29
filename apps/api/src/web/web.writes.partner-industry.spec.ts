import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;

function writePrisma(overrides: Record<string, unknown> = {}) {
  const client: Record<string, unknown> = {
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [] },
    ...overrides,
  };
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
  return prismaWith(client);
}

const industryRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Manufacturing' },
  fullName: { en_US: 'Manufacturing / All' },
  active: true,
  ...overrides,
});

describe('res.partner.industry writes', () => {
  test('create maps fields and applies defaults', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      partnerIndustry: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 1n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner.industry',
          method: 'create',
          args: [{ name: 'Manufacturing', full_name: 'Manufacturing / All' }],
        },
        sessionUser,
      ),
    ).toBe(1);
    expect(created).toEqual({
      active: true,
      name: 'Manufacturing',
      fullName: 'Manufacturing / All',
    });
  });

  test('write updates mapped columns', async () => {
    let update: unknown;
    const prisma = writePrisma({
      partnerIndustry: {
        updateMany: async (args: unknown) => {
          update = args;
          return { count: 1 };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'res.partner.industry', method: 'write', args: [[1], { active: false }] },
        sessionUser,
      ),
    ).toBe(true);
    expect(update).toEqual({ where: { id: { in: [1n] } }, data: { active: false } });
  });

  test('web_save on empty ids creates and returns the projection', async () => {
    const prisma = writePrisma({
      partnerIndustry: {
        create: async () => ({ id: 1n }),
        findMany: async () => [industryRow()],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner.industry',
          method: 'web_save',
          args: [[], { name: 'Manufacturing' }],
          kwargs: { specification: { name: {}, full_name: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 1, name: 'Manufacturing', full_name: 'Manufacturing / All' }]);
  });
});
