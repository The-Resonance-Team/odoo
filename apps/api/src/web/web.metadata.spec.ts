import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
describe('get_metadata', () => {
  test('returns stub metadata rows', async () => {
    const prisma = prismaWith({} as any);
    expect(
      await callModel(
        prisma as PrismaService,
        { model: 'res.partner', method: 'get_metadata', args: [[5]] },
        1n,
      ),
    ).toEqual([
      { id: 5, create_uid: false, create_date: false, write_uid: false, write_date: false },
    ]);
  });
});
