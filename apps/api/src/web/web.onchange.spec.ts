import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

describe('web onchange', () => {
  test('returns empty onchange result for allow-listed models', async () => {
    const prisma = prismaWith({
      userRole: { findMany: async () => [] },
      roleInheritance: { findMany: async () => [] },
      externalIdentifier: { findMany: async () => [] },
    } as any);
    expect(
      await callModel(
        prisma as PrismaService,
        {
          model: 'res.partner',
          method: 'onchange',
          args: [[], { name: 'A' }, [], { name: {} }],
          kwargs: {},
        },
        1n,
      ),
    ).toEqual({});
  });
});
