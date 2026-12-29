import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';

function prismaWith(client: Record<string, unknown>): PrismaService {
  return { client } as unknown as PrismaService;
}

const prisma = prismaWith({}) as unknown as PrismaService;

// Other allow-listed models keep the sanitized safe echo; res.partner has its
// own Odoo-faithful onchange (see web.onchange.partner.spec.ts).
describe('web onchange safe echo', () => {
  test('echoes sanitized writable scalar/many2one values (Odoo ids, values, field_names, spec shape)', async () => {
    expect(
      await callModel(
        prisma,
        {
          model: 'res.company',
          method: 'onchange',
          args: [
            [],
            { name: 'Alice', email: 'a@example.com', active: true, sequence: 2, parent_id: 5 },
            [],
            { name: {} },
          ],
          kwargs: {},
        },
        1n,
      ),
    ).toEqual({
      value: { name: 'Alice', email: 'a@example.com', active: true, sequence: 2, parent_id: 5 },
      warning: false,
    });
  });

  test('normalizes many2one values and clears with false/null', async () => {
    expect(
      await callModel(
        prisma,
        {
          model: 'res.company',
          method: 'onchange',
          args: [{ currency_id: [3, 'USD'], parent_id: false, partner_id: null }],
          kwargs: {},
        },
        1n,
      ),
    ).toEqual({
      value: { currency_id: 3, parent_id: false, partner_id: false },
      warning: false,
    });
  });

  test('ignores unknown fields and x2many fields silently', async () => {
    expect(
      await callModel(
        prisma,
        {
          model: 'res.company',
          method: 'onchange',
          args: [{ name: 'A', nope: 'x', child_ids: [[6, 0, [1, 2]]] }],
          kwargs: {},
        },
        1n,
      ),
    ).toEqual({ value: { name: 'A' }, warning: false });
  });

  test('ignores known but non-writable fields silently', async () => {
    expect(
      await callModel(
        prisma,
        {
          model: 'res.company',
          method: 'onchange',
          args: [{ display_name: 'X', country_id: 2, name: 'A' }],
          kwargs: {},
        },
        1n,
      ),
    ).toEqual({ value: { name: 'A' }, warning: false });
  });

  test('rejects invalid scalar/many2one values', async () => {
    await expect(
      callModel(
        prisma,
        { model: 'res.company', method: 'onchange', args: [{ sequence: 'ten' }], kwargs: {} },
        1n,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      callModel(
        prisma,
        { model: 'res.company', method: 'onchange', args: [{ parent_id: 'bad' }], kwargs: {} },
        1n,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  test('returns empty value for missing/non-object values or read-only model', async () => {
    expect(
      await callModel(
        prisma,
        { model: 'res.company', method: 'onchange', args: [], kwargs: {} },
        1n,
      ),
    ).toEqual({ value: {}, warning: false });

    expect(
      await callModel(
        prisma,
        { model: 'res.users', method: 'onchange', args: [{ name: 'X' }], kwargs: {} },
        1n,
      ),
    ).toEqual({ value: {}, warning: false });
  });
});
