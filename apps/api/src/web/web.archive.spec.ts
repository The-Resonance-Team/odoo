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

describe('action_archive/unarchive', () => {
  test('archives partner by setting active false', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      partner: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updated = args.data;
          return { count: 1 };
        },
        findMany: async () => [{ id: 5n, name: 'Alice', parentId: null, parent: null }],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'res.partner', method: 'action_archive', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(updated).toEqual({ active: false });
  });
});
