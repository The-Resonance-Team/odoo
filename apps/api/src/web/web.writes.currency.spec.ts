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

describe('res.currency writes', () => {
  test('write maps editable currency fields', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      currency: {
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
          model: 'res.currency',
          method: 'write',
          args: [[1], { symbol: '$', position: 'before', active: false }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(updated).toEqual({ symbol: '$', position: 'before', active: false });
  });
});
