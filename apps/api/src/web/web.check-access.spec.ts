import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
describe('check_access_rights', () => {
  test('returns true (coarse stub)', async () => {
    const prisma = prismaWith({} as any);
    expect(
      await callModel(
        prisma as PrismaService,
        {
          model: 'res.partner',
          method: 'check_access_rights',
          args: ['read'],
          kwargs: { raise_exception: false },
        },
        1n,
      ),
    ).toBe(true);
  });
});
