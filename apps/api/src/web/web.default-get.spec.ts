import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

// Odoo 20: models.py default_get() returns defaults for requested fields.
// The rewrite derives static defaults from the write surface (ModelWrites.defaults)
// for writable fields with descriptor metadata; it never invents DB-dependent defaults.
describe('default_get', () => {
  test('uses ModelWrites.defaults for mapped writable fields and falls back to type defaults', async () => {
    const prisma = prismaWith({});
    expect(
      await callModel(
        prisma as PrismaService,
        {
          model: 'res.partner',
          method: 'default_get',
          args: [['name', 'active', 'is_company', 'color', 'type', 'parent_id']],
        },
        1n,
      ),
    ).toEqual({
      name: false,
      active: true,
      is_company: false,
      color: 0,
      type: 'contact',
      parent_id: false,
    });
  });

  test('skips unknown fields and only returns requested fields', async () => {
    const prisma = prismaWith({});
    expect(
      await callModel(prisma as PrismaService, {
        model: 'res.partner',
        method: 'default_get',
        args: [['name', 'nope', 'email']],
      }),
    ).toEqual({ name: false, email: false });
  });

  test('returns type-based defaults for read-only models without a write surface', async () => {
    const prisma = prismaWith({});
    expect(
      await callModel(prisma as PrismaService, {
        model: 'ir.ui.menu',
        method: 'default_get',
        args: [['name', 'sequence', 'active', 'parent_id', 'child_id']],
      }),
    ).toEqual({
      name: false,
      sequence: 0,
      active: false,
      parent_id: false,
      child_id: [],
    });
  });

  test('returns an empty object when no fields are requested', async () => {
    const prisma = prismaWith({});
    expect(
      await callModel(prisma as PrismaService, {
        model: 'res.partner',
        method: 'default_get',
        args: [[]],
      }),
    ).toEqual({});
  });
});
