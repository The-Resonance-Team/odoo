import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const partnerRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  completeName: 'Alice',
  type: 'contact',
  isCompany: false,
  active: true,
  parentId: null,
  parent: null,
  commercialPartner: null,
  company: null,
  email: 'alice@example.com',
  phone: null,
  street: '1 Main Street',
  street2: null,
  postalCode: '1000',
  city: 'Hanoi',
  country: { id: 3n, name: { en_US: 'Vietnam' } },
  region: null,
  taxIdentifier: null,
  website: null,
  jobTitle: null,
  language: 'en_US',
  timezone: 'Asia/Ho_Chi_Minh',
  color: 2,
  ...overrides,
});

// Odoo 20: res.partner reads through the generic model surface.
describe('res.partner adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ partner: { findMany: async () => [partnerRow()] } });
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'read',
        args: [[5], ['name', 'display_name', 'country_id', 'email']],
      }),
    ).toEqual([
      {
        id: 5,
        name: 'Alice',
        display_name: 'Alice',
        country_id: [3, 'Vietnam'],
        email: 'alice@example.com',
      },
    ]);
  });

  test('display_name follows the parent chain of an address partner', async () => {
    const prisma = prismaWith({
      partner: {
        findMany: async () => [
          partnerRow({
            id: 6n,
            name: 'Bob',
            parentId: 1n,
            parent: { id: 1n, name: 'Acme' },
            commercialPartner: { id: 1n, name: 'Acme' },
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'res.partner',
      method: 'read',
      args: [[6], ['display_name', 'parent_id', 'commercial_partner_id']],
    })) as Record<string, unknown>[];
    expect(records[0]?.display_name).toBe('Acme, Bob');
    expect(records[0]?.parent_id).toEqual([1, 'Acme']);
    expect(records[0]?.commercial_partner_id).toEqual([1, 'Acme']);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      partner: {
        findMany: async () => [
          partnerRow({ id: 5n, name: 'Alice' }),
          partnerRow({ id: 7n, name: 'Bob', email: 'bob@example.com' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'res.partner',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Bob']], fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 7, name: 'Bob' }]);
  });

  test('name_search returns id/name pairs for the autocomplete', async () => {
    const prisma = prismaWith({
      partner: {
        findMany: async () => [
          partnerRow({ id: 5n, name: 'Alice' }),
          partnerRow({ id: 7n, name: 'Bob' }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'name_search',
        args: [],
        kwargs: { name: 'ali' },
      }),
    ).toEqual([[5, 'Alice']]);
  });

  test('a write on res.partner without a session is forbidden', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'res.partner',
        method: 'write',
        args: [[5], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
