import { describe, expect, test } from 'bun:test';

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

const prismaRows = (rows: unknown[]) => prismaWith({ partner: { findMany: async () => rows } });

// Odoo 20: the implicit active_test filter of _search (odoo/orm/models.py:4868).
describe('active_test', () => {
  const rows = [
    partnerRow({ id: 1n, name: 'Active' }),
    partnerRow({ id: 2n, name: 'Archived', active: false }),
  ];

  test('search_read hides inactive records by default', async () => {
    const result = (await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'search_read',
      args: [[]],
      kwargs: { fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(result).toEqual([{ id: 1, name: 'Active' }]);
  });

  test('context.active_test false shows them', async () => {
    const result = (await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'search_read',
      args: [[]],
      kwargs: { fields: ['name'], context: { active_test: false } },
    })) as Record<string, unknown>[];
    expect(result.map((record) => record.name)).toEqual(['Active', 'Archived']);
  });

  test('a domain on active disables the implicit filter', async () => {
    const result = (await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'search_read',
      args: [[['active', '=', false]]],
      kwargs: { fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(result).toEqual([{ id: 2, name: 'Archived' }]);
  });

  test('read by id still serves an inactive record', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'read',
      args: [[2], ['name']],
    });
    expect(result).toEqual([{ id: 2, name: 'Archived' }]);
  });
});
