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

const formattedReadGroup = (rows: unknown[], kwargs: Record<string, unknown>) =>
  callModel(prismaRows(rows), {
    model: 'res.partner',
    method: 'formatted_read_group',
    args: [],
    kwargs,
  }) as Promise<Record<string, unknown>[]>;

// Odoo 20: formatted_read_group (addons/web/models/models.py:1069) and
// _web_read_group_format (addons/web/models/models.py:1397).
describe('formatted_read_group', () => {
  const rows = [
    partnerRow({ id: 1n, name: 'Alice', color: 1 }),
    partnerRow({ id: 2n, name: 'Bob', color: 3, type: 'invoice', country: null }),
    partnerRow({ id: 3n, name: 'Carol', color: 2 }),
  ];

  test('groups several levels in one pass with a combined domain', async () => {
    const groups = await formattedReadGroup(rows, {
      domain: [],
      groupby: ['type', 'country_id'],
      aggregates: [],
    });
    expect(groups).toEqual([
      {
        type: 'contact',
        country_id: [3, 'Vietnam'],
        __extra_domain: [
          ['type', '=', 'contact'],
          ['country_id', '=', 3],
        ],
        __count: 2,
      },
      {
        type: 'invoice',
        country_id: false,
        __extra_domain: [
          ['type', '=', 'invoice'],
          ['country_id', '=', false],
        ],
        __count: 1,
      },
    ]);
  });

  test('aggregates, having, order and limit', async () => {
    const groups = await formattedReadGroup(rows, {
      domain: [],
      groupby: ['type'],
      aggregates: ['color:sum'],
      having: [['color:sum', '>=', 3]],
      order: 'color:sum desc',
      limit: 1,
    });
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      type: 'contact',
      __extra_domain: [['type', '=', 'contact']],
      'color:sum': 3,
      __count: 2,
    });
  });

  test('an empty groupby is one row of aggregates', async () => {
    const groups = await formattedReadGroup(rows, {
      domain: [],
      groupby: [],
      aggregates: ['color:sum'],
    });
    expect(groups).toEqual([{ __extra_domain: [], 'color:sum': 6, __count: 3 }]);
  });

  test('grouping sets returns one group list per set', async () => {
    const result = (await callModel(prismaRows(rows), {
      model: 'res.partner',
      method: 'formatted_read_grouping_sets',
      args: [],
      kwargs: {
        domain: [],
        grouping_sets: [['type'], ['active']],
        aggregates: [],
      },
    })) as Record<string, unknown>[][];
    expect(result).toHaveLength(2);
    expect(result[0].map((group) => group.type)).toEqual(['contact', 'invoice']);
    expect(result[1]).toEqual([
      { active: true, __extra_domain: [['active', '=', true]], __count: 3 },
    ]);
  });

  test('rejects a malformed grouping_sets', async () => {
    await expect(
      callModel(prismaRows(rows), {
        model: 'res.partner',
        method: 'formatted_read_grouping_sets',
        args: [],
        kwargs: { domain: [], grouping_sets: 'type' },
      }),
    ).rejects.toThrow('grouping_sets must be a list');
  });
});
