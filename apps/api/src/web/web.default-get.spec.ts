import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

describe('default_get', () => {
  test('returns type defaults for requested fields', async () => {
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
          method: 'default_get',
          args: [['name', 'active', 'color', 'parent_id']],
        },
        1n,
      ),
    ).toEqual({ name: false, active: false, color: 0, parent_id: false });
  });
});
