import { describe, expect, test } from 'bun:test';

import { groupKey } from './web.groupby';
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

const partnerPrisma = (rows: unknown[], extra: Record<string, unknown> = {}) =>
  prismaWith({ partner: { findMany: async () => rows }, ...extra });

const readGroup = (prisma: ReturnType<typeof partnerPrisma>, kwargs: Record<string, unknown>) =>
  callModel(prisma, {
    model: 'res.partner',
    method: 'web_read_group',
    args: [],
    kwargs,
  }) as Promise<{
    groups: Record<string, unknown>[];
    length: number;
  }>;

// Odoo 20: web_read_group (addons/web/models/models.py:614) and
// _web_read_group_format (addons/web/models/models.py:1397).
describe('web_read_group', () => {
  const rows = [
    partnerRow({ id: 1n, name: 'Alice', color: 1 }),
    partnerRow({ id: 2n, name: 'Bob', color: 3, type: 'invoice', country: null }),
    partnerRow({ id: 3n, name: 'Carol', color: 2 }),
  ];

  test('groups a selection field with counts and extra domains', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['type'],
      aggregates: [],
    });
    expect(result.groups).toEqual([
      { type: 'contact', __extra_domain: [['type', '=', 'contact']], __count: 2 },
      { type: 'invoice', __extra_domain: [['type', '=', 'invoice']], __count: 1 },
    ]);
    expect(result.length).toBe(2);
  });

  test('groups a many2one field as [id, display_name] with false last', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['country_id'],
      aggregates: [],
    });
    expect(
      result.groups.map((group) => [group.country_id, group.__extra_domain, group.__count]),
    ).toEqual([
      [[3, 'Vietnam'], [['country_id', '=', 3]], 2],
      [false, [['country_id', '=', false]], 1],
    ]);
  });

  test('aggregates over the group records', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [['type', '=', 'contact']],
      groupby: ['country_id'],
      aggregates: ['color:sum', 'color:max'],
    });
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]['color:sum']).toBe(3);
    expect(result.groups[0]['color:max']).toBe(2);
    expect(result.groups[0].__count).toBe(2);
  });

  test('a full page counts the remaining groups, a partial page does not', async () => {
    const types = ['a', 'b', 'c'].map((type, index) => partnerRow({ id: BigInt(index + 1), type }));
    const full = await readGroup(partnerPrisma(types), {
      domain: [],
      groupby: ['type'],
      aggregates: [],
      limit: 2,
    });
    expect(full.groups).toHaveLength(2);
    expect(full.length).toBe(3);
    const partial = await readGroup(partnerPrisma(types), {
      domain: [],
      groupby: ['type'],
      aggregates: [],
      offset: 1,
      limit: 80,
    });
    expect(partial.groups).toHaveLength(2);
    expect(partial.length).toBe(3);
    const empty = await readGroup(partnerPrisma(types), {
      domain: [],
      groupby: ['type'],
      offset: 5,
    });
    expect(empty).toEqual({ groups: [], length: 0 });
  });

  test('unfolds a group into __records with the unfold specification', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['country_id'],
      aggregates: [],
      opening_info: [{ value: 3, folded: false, offset: 0, limit: 80 }],
      unfold_read_specification: { name: {} },
    });
    const vietnam = result.groups[0];
    expect(vietnam.__records).toEqual([
      { id: 1, name: 'Alice' },
      { id: 3, name: 'Carol' },
    ]);
    expect(result.groups[1].__records).toBeUndefined();
  });

  test('a folded group is not unfolded', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['country_id'],
      aggregates: [],
      opening_info: [{ value: 3, folded: true }],
      unfold_read_specification: { name: {} },
    });
    expect(result.groups[0].__records).toBeUndefined();
  });

  test('a progressbar domain filters the unfolded records', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['country_id'],
      aggregates: [],
      opening_info: [{ value: 3, folded: false, progressbar_domain: [['name', '=', 'Carol']] }],
      unfold_read_specification: { name: {} },
    });
    expect(result.groups[0].__records).toEqual([{ id: 3, name: 'Carol' }]);
  });

  test('an offset past the count is reset and reported as __offset', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['country_id'],
      aggregates: [],
      opening_info: [{ value: 3, folded: false, offset: 9 }],
      unfold_read_specification: { name: {} },
    });
    expect(result.groups[0].__offset).toBe(0);
    expect(result.groups[0].__records).toHaveLength(2);
  });

  test('a second grouping level is opened under __groups', async () => {
    const result = await readGroup(partnerPrisma(rows), {
      domain: [],
      groupby: ['type', 'country_id'],
      aggregates: [],
      opening_info: [{ value: 'contact', folded: false, groups: [{ value: 3, folded: false }] }],
      unfold_read_specification: { name: {} },
    });
    const contact = result.groups[0];
    const subgroups = (contact.__groups as { groups: Record<string, unknown>[] }).groups;
    expect(subgroups[0].country_id).toEqual([3, 'Vietnam']);
    expect(subgroups[0].__records).toEqual([
      { id: 1, name: 'Alice' },
      { id: 3, name: 'Carol' },
    ]);
  });

  test('groupby_read_specification adds __values from the related model', async () => {
    const companyRow = {
      id: 4n,
      name: 'ACME',
      active: true,
      sequence: 1,
      currency: { id: 2n, code: 'USD' },
      partner: { id: 9n, name: 'ACME', country: null },
      parent: null,
      children: [],
      email: null,
      phone: null,
    };
    const result = await readGroup(
      partnerPrisma([partnerRow({ company: { id: 4n, name: 'ACME' } })], {
        company: { findMany: async () => [companyRow] },
      }),
      {
        domain: [],
        groupby: ['company_id'],
        aggregates: [],
        groupby_read_specification: { company_id: { name: {} } },
      },
    );
    expect(result.groups[0].__values).toEqual({ id: 4, name: 'ACME' });
  });

  test('rejects a missing groupby, an unknown field and a bad aggregate', async () => {
    const prisma = partnerPrisma(rows);
    await expect(readGroup(prisma, { domain: [], groupby: [] })).rejects.toThrow(
      'Need at least one item to groupby',
    );
    await expect(readGroup(prisma, { domain: [], groupby: ['nope'] })).rejects.toThrow(
      'Cannot group by nope',
    );
    await expect(
      readGroup(prisma, { domain: [], groupby: ['type'], aggregates: ['color:nope'] }),
    ).rejects.toThrow('nope is not a valid aggregate');
    await expect(
      readGroup(prisma, { domain: [], groupby: ['type'], aggregates: ['nope:sum'] }),
    ).rejects.toThrow('Cannot aggregate nope');
  });
});

// The date bucket helpers are exercised directly: no allow-listed model has a
// date field yet.
describe('date grouping keys', () => {
  const dateField = { type: 'date', string: 'Date' } as const;
  const datetimeField = { type: 'datetime', string: 'Date' } as const;
  const spec = (granularity: string) => ({
    spec: `date:${granularity}`,
    field: 'date',
    granularity,
  });

  test('buckets a date by month, quarter, year, week and day', () => {
    const record = { id: 1, date: '2026-02-15' };
    expect(groupKey(record, spec('month'), dateField)).toBe('2026-02-01');
    expect(groupKey(record, spec('quarter'), dateField)).toBe('2026-01-01');
    expect(groupKey(record, spec('year'), dateField)).toBe('2026-01-01');
    expect(groupKey(record, spec('week'), dateField)).toBe('2026-02-09');
    expect(groupKey(record, spec('day'), dateField)).toBe('2026-02-15');
  });

  test('serializes a datetime bucket with the time', () => {
    expect(groupKey({ id: 1, date: '2026-02-15 10:30:00' }, spec('hour'), datetimeField)).toBe(
      '2026-02-15 10:00:00',
    );
  });

  test('extracts integer date parts', () => {
    const record = { id: 1, date: '2026-02-15' };
    expect(groupKey(record, spec('month_number'), dateField)).toBe(2);
    expect(groupKey(record, spec('iso_week_number'), dateField)).toBe(7);
  });

  test('a false date groups as false', () => {
    expect(groupKey({ id: 1, date: false }, spec('month'), dateField)).toBe(false);
  });
});
