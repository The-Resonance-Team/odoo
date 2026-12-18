import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const currencyRow = {
  id: 2n,
  code: 'USD',
  symbol: '$',
  fullName: 'US Dollar',
  active: true,
  position: 'before',
  rounding: 0.01,
  decimalPlaces: 2,
  isoNumeric: 840,
  unitLabel: null,
  subunitLabel: null,
};

const menuRow = (id: number, name: string, sequence: number) => ({
  id: BigInt(id),
  name: { en_US: name },
  sequence,
  active: true,
  webIcon: null,
  actionReference: null,
  parent: null,
  children: [],
  roles: [],
});

// Odoo 20: the generic read methods of /web/dataset/call_kw.
describe('callModel read methods', () => {
  test('read projects the requested fields', async () => {
    const prisma = prismaWith({
      currency: { findMany: async () => [currencyRow] },
      currencyRate: {
        findMany: async () => [
          { currencyId: 2n, rate: 0.5, effectiveDate: new Date('2026-01-02T00:00:00Z') },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'res.currency',
        method: 'read',
        args: [[2], ['inverse_rate', 'rate_date', 'symbol']],
      }),
    ).toEqual([{ id: 2, inverse_rate: 2, rate_date: '2026-01-02', symbol: '$' }]);
  });

  test('search_read filters the domain, orders, paginates and projects', async () => {
    const prisma = prismaWith({
      menu: {
        findMany: async () => [
          menuRow(1, 'Alpha', 30),
          menuRow(2, 'Beta', 20),
          menuRow(3, 'Alpine', 10),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'ir.ui.menu',
      method: 'search_read',
      args: [],
      kwargs: {
        domain: [['name', 'ilike', 'al']],
        fields: ['name', 'sequence'],
        order: 'sequence desc',
        limit: 1,
        offset: 1,
      },
    })) as Record<string, unknown>[];
    // 'al' matches Alpha and Alpine; descending sequence puts Alpha first, offset 1 keeps Alpine.
    expect(records).toEqual([{ id: 3, name: 'Alpine', sequence: 10 }]);
  });

  test('search_count counts the domain and honours the limit', async () => {
    const prisma = prismaWith({
      language: {
        findMany: async () => [
          {
            id: 1n,
            name: 'English (US)',
            code: 'en_US',
            isoCode: 'en',
            urlCode: 'en_US',
            active: true,
            direction: 'ltr',
            dateFormat: '%m/%d/%Y',
            timeFormat: '%H:%M:%S',
            weekStart: '7',
            grouping: '[3,0]',
            decimalPoint: '.',
            thousandsSeparator: ',',
          },
          {
            id: 2n,
            name: 'French',
            code: 'fr_FR',
            isoCode: 'fr',
            urlCode: 'fr_FR',
            active: true,
            direction: 'ltr',
            dateFormat: '%d/%m/%Y',
            timeFormat: '%H:%M:%S',
            weekStart: '1',
            grouping: '[3,0]',
            decimalPoint: ',',
            thousandsSeparator: ' ',
          },
        ],
      },
    });
    expect(
      await callModel(prisma, { model: 'res.lang', method: 'search_count', args: [[], 1] }),
    ).toBe(1);
    expect(
      await callModel(prisma, { model: 'res.lang', method: 'search_count', args: [[], 0] }),
    ).toBe(2);
  });

  test('fields_get filters by field names and attributes', async () => {
    const prisma = prismaWith({});
    const fields = (await callModel(prisma, {
      model: 'res.company',
      method: 'fields_get',
      args: [
        ['name', 'child_ids'],
        ['type', 'string'],
      ],
    })) as Record<string, Record<string, unknown>>;
    expect(Object.keys(fields).sort()).toEqual(['child_ids', 'name']);
    expect(fields.name).toEqual({ type: 'char', string: 'Company Name' });
    expect(fields.child_ids).toEqual({ type: 'one2many', string: 'Branches' });
  });

  test('name_search matches names with the operator and returns id/name pairs', async () => {
    const prisma = prismaWith({
      role: {
        findMany: async () => [
          {
            id: 1n,
            name: { en_US: 'Settings' },
            sequence: 1,
            privilege: null,
            implies: [],
            users: [],
          },
          {
            id: 2n,
            name: { en_US: 'Sales' },
            sequence: 2,
            privilege: null,
            implies: [],
            users: [],
          },
        ],
      },
    });
    expect(
      await callModel(prisma, { model: 'res.groups', method: 'name_search', args: ['sa'] }),
    ).toEqual([[2, 'Sales']]);
  });

  test('get_views serves the stored arch and the model field metadata', async () => {
    const prisma = prismaWith({
      view: {
        findFirst: async () => ({ id: 4n, archDb: { en_US: '<form><field name="name"/></form>' } }),
      },
    });
    const result = (await callModel(prisma, {
      model: 'res.company',
      method: 'get_views',
      args: [],
      kwargs: { views: [[4, 'form']], options: { toolbar: true } },
    })) as { views: Record<string, Record<string, unknown>>; models: Record<string, unknown> };
    expect(result.views.form).toEqual({
      arch: '<form><field name="name"/></form>',
      id: 4,
      toolbar: {},
    });
    expect(Object.keys(result.models)).toEqual(['res.company']);
  });

  test('res.lang.get_installed lists the active languages as code/name pairs', async () => {
    const prisma = prismaWith({
      language: {
        findMany: async () => [
          { code: 'en_US', name: 'English (US)' },
          { code: 'fr_FR', name: 'French' },
        ],
      },
    });
    expect(await callModel(prisma, { model: 'res.lang', method: 'get_installed' })).toEqual([
      ['en_US', 'English (US)'],
      ['fr_FR', 'French'],
    ]);
  });

  test('res.currency.get_all_currencies keys the active currencies by id', async () => {
    const prisma = prismaWith({
      currency: {
        findMany: async () => [
          { id: 2n, code: 'USD', symbol: '$', position: 'before', decimalPlaces: 2 },
        ],
      },
    });
    expect(
      await callModel(prisma, { model: 'res.currency', method: 'get_all_currencies' }),
    ).toEqual({ 2: { name: 'USD', symbol: '$', position: 'before', digits: [69, 2] } });
  });

  test('ir.ui.view is served from the View table with the translated arch', async () => {
    const prisma = prismaWith({
      view: {
        findMany: async () => [
          {
            id: 4n,
            name: 'company.form',
            modelName: 'res.company',
            key: 'company_form',
            priority: 16,
            type: 'form',
            archDb: { en_US: '<form><field name="name"/></form>' },
            inheritId: null,
            inherit: null,
            mode: 'primary',
            active: true,
            roles: [],
          },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'ir.ui.view',
        method: 'read',
        args: [[4], ['arch', 'model', 'type']],
      }),
    ).toEqual([
      { id: 4, arch: '<form><field name="name"/></form>', model: 'res.company', type: 'form' },
    ]);
  });

  test('get_views falls back to a default view when no row exists', async () => {
    const prisma = prismaWith({ view: { findFirst: async () => null } });
    const result = (await callModel(prisma, {
      model: 'res.users',
      method: 'get_views',
      kwargs: { views: [[false, 'form']] },
    })) as { views: Record<string, Record<string, unknown>> };
    expect(result.views.form.id).toBe(false);
    expect(String(result.views.form.arch)).toContain('<form>');
  });
});
