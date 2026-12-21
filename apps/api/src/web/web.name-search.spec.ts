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

// Odoo 20: web_name_search (addons/web/models/models.py:60-124).
describe('web_name_search', () => {
  const rows = [
    partnerRow({ id: 1n, name: 'Alice' }),
    partnerRow({ id: 2n, name: 'Alina', type: 'invoice' }),
    partnerRow({ id: 3n, name: 'Bob' }),
  ];

  test('reads the matched records with the specification and the formatted display name', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'web_name_search',
      args: [],
      kwargs: {
        name: 'ali',
        operator: 'ilike',
        domain: [],
        limit: 10,
        specification: { display_name: {}, email: {} },
      },
    });
    expect(result).toEqual([
      {
        id: 1,
        display_name: 'Alice',
        email: 'alice@example.com',
        __formatted_display_name: 'Alice',
      },
      {
        id: 2,
        display_name: 'Alina',
        email: 'alice@example.com',
        __formatted_display_name: 'Alina',
      },
    ]);
  });

  test('no __formatted_display_name when display_name is not requested', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'web_name_search',
      args: [],
      kwargs: { name: 'ali', operator: 'ilike', domain: [], specification: { email: {} } },
    });
    expect(result).toEqual([
      { id: 1, email: 'alice@example.com' },
      { id: 2, email: 'alice@example.com' },
    ]);
  });

  test('the domain restricts the matches', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'web_name_search',
      args: [],
      kwargs: {
        name: '',
        operator: 'ilike',
        domain: [['type', '=', 'invoice']],
        specification: { name: {} },
      },
    });
    expect(result).toEqual([{ id: 2, name: 'Alina' }]);
  });
});
