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

const partnerPrisma = (rows: unknown[]) => prismaWith({ partner: { findMany: async () => rows } });

// Odoo 20: web_read (addons/web/models/models.py:362).
describe('web_read', () => {
  test('projects the specification with id always included', async () => {
    const prisma = partnerPrisma([partnerRow()]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: { specification: { name: {}, email: {} } },
      }),
    ).toEqual([{ id: 5, name: 'Alice', email: 'alice@example.com' }]);
  });

  test('an id-only specification skips the load, like Odoo', async () => {
    const prisma = prismaWith({
      partner: {
        findMany: async () => {
          throw new Error('must not load');
        },
      },
    });
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[7]],
        kwargs: { specification: { id: {} } },
      }),
    ).toEqual([{ id: 7 }]);
  });

  test('a many2one sub-spec resolves id and display_name from the stored pair', async () => {
    const prisma = partnerPrisma([partnerRow()]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: {
          specification: { country_id: { fields: { display_name: {} } } },
        },
      }),
    ).toEqual([{ id: 5, country_id: { id: 3, display_name: 'Vietnam' } }]);
  });

  test('a false many2one stays false under a sub-spec', async () => {
    const prisma = partnerPrisma([partnerRow({ country: null })]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: { specification: { country_id: { fields: { display_name: {} } } } },
      }),
    ).toEqual([{ id: 5, country_id: false }]);
  });

  test('a nested read of other co-model fields is a 400, not a silent empty', async () => {
    const prisma = partnerPrisma([partnerRow()]);
    await expect(
      callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: { specification: { country_id: { fields: { code: {} } } } },
      }),
    ).rejects.toThrow('nested reads of code are not served');
  });

  test('an unknown field fails even with no records', async () => {
    const prisma = partnerPrisma([]);
    await expect(
      callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[]],
        kwargs: { specification: { nope: {} } },
      }),
    ).rejects.toThrow('res.partner has no field nope');
  });

  test('a missing specification is a 400', async () => {
    const prisma = partnerPrisma([partnerRow()]);
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'web_read', args: [[5]] }),
    ).rejects.toThrow('specification is required');
  });
});

// Odoo 20: web_search_read and _format_web_search_read_results
// (addons/web/models/models.py:130-172).
describe('web_search_read', () => {
  const rows = [
    partnerRow({ id: 1n, name: 'Alpha', email: 'a@example.com' }),
    partnerRow({ id: 2n, name: 'Beta', email: 'b@example.com' }),
    partnerRow({ id: 3n, name: 'Alpine', email: 'c@example.com' }),
  ];

  test('searches, orders, pages and projects', async () => {
    const result = (await callModel(partnerPrisma(rows), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: {
        domain: [['name', 'ilike', 'al']],
        specification: { name: {} },
        order: 'name desc',
        offset: 1,
        limit: 1,
      },
    })) as { length: number; records: unknown[] };
    // 'al' matches Alpha and Alpine; descending name puts Alpine first, offset 1 keeps Alpha.
    expect(result.records).toEqual([{ id: 1, name: 'Alpha' }]);
    // A full page counts the domain: two matches.
    expect(result.length).toBe(2);
  });

  test('a partial page reports offset plus length, without counting', async () => {
    const result = (await callModel(partnerPrisma(rows), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: { domain: [], specification: { name: {} }, offset: 1, limit: 80 },
    })) as { length: number; records: unknown[] };
    expect(result.records).toHaveLength(2);
    expect(result.length).toBe(3);
  });

  test('an empty page is length 0 even with an offset', async () => {
    const result = await callModel(partnerPrisma(rows), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: { domain: [], specification: { name: {} }, offset: 10, limit: 80 },
    });
    expect(result).toEqual({ length: 0, records: [] });
  });

  test('count_limit caps the counted length', async () => {
    const five = [
      ...rows,
      partnerRow({ id: 4n, name: 'Gamma' }),
      partnerRow({ id: 5n, name: 'Delta' }),
    ];
    const result = (await callModel(partnerPrisma(five), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: { domain: [], specification: { name: {} }, limit: 2, count_limit: 4 },
    })) as { length: number; records: unknown[] };
    expect(result.records).toHaveLength(2);
    // A full page counts the domain, capped at count_limit (the real count is 5).
    expect(result.length).toBe(4);
  });

  test('a count_limit already reached skips the count, like Odoo', async () => {
    const five = [
      ...rows,
      partnerRow({ id: 4n, name: 'Gamma' }),
      partnerRow({ id: 5n, name: 'Delta' }),
    ];
    const result = (await callModel(partnerPrisma(five), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: { domain: [], specification: { name: {} }, limit: 2, count_limit: 1 },
    })) as { length: number; records: unknown[] };
    // count_limit <= offset + len, so Odoo reports the page length only.
    expect(result.length).toBe(2);
  });

  test('force_search_count in context counts even a partial page', async () => {
    const result = (await callModel(partnerPrisma(rows), {
      model: 'res.partner',
      method: 'web_search_read',
      args: [],
      kwargs: {
        domain: [],
        specification: { name: {} },
        limit: 10,
        context: { force_search_count: true },
      },
    })) as { length: number; records: unknown[] };
    expect(result.records).toHaveLength(3);
    expect(result.length).toBe(3);
  });
});
