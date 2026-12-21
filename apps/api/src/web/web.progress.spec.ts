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

// Odoo 20: read_progress_bar (addons/web/models/models.py:1632).
describe('read_progress_bar', () => {
  const rows = [
    partnerRow({ id: 1n, type: 'contact' }),
    partnerRow({ id: 2n, type: 'contact' }),
    partnerRow({ id: 3n, type: 'invoice', country: null }),
  ];

  test('counts each progress state per group, keyed like Odoo', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'read_progress_bar',
      args: [],
      kwargs: {
        domain: [],
        group_by: 'country_id',
        progress_bar: {
          field: 'type',
          colors: { contact: 'success', invoice: 'warning' },
        },
      },
    });
    expect(result).toEqual({
      '3': { contact: 2, invoice: 0 },
      False: { contact: 0, invoice: 1 },
    });
  });

  test('states outside the colors dict are ignored', async () => {
    const result = await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'read_progress_bar',
      args: [],
      kwargs: {
        domain: [],
        group_by: 'country_id',
        progress_bar: { field: 'type', colors: { contact: 'success' } },
      },
    });
    expect(result).toEqual({ '3': { contact: 2 } });
  });

  test('requires a group_by field', async () => {
    await expect(
      callModel(prismaRows(rows), {
        model: 'res.partner',
        method: 'read_progress_bar',
        args: [],
        kwargs: { domain: [], progress_bar: { field: 'type', colors: {} } },
      }),
    ).rejects.toThrow('group_by must be a field name');
  });
});
