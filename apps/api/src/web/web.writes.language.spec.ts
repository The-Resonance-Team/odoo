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

describe('res.lang writes', () => {
  test('write maps language fields', async () => {
    let updated: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      language: {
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
          model: 'res.lang',
          method: 'write',
          args: [[1], { name: 'English', active: true, decimal_point: '.' }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(updated).toEqual({ name: 'English', active: true, decimalPoint: '.' });
  });
});
