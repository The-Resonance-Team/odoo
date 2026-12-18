import { describe, expect, test } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { WebService } from './web.service';

function serviceWith(client: Record<string, unknown>): WebService {
  return new WebService({ client } as unknown as PrismaService);
}

describe('WebService.loadMenus', () => {
  test('builds the root, propagates the app id and reads external ids', async () => {
    const service = serviceWith({
      menu: {
        findMany: async () => [
          { id: 2n, name: { en_US: 'Contacts' }, parentId: 1n, actionReference: null, roles: [] },
          {
            id: 1n,
            name: { en_US: 'Apps' },
            parentId: null,
            actionReference: 'ir.actions.client,1',
            roles: [],
          },
        ],
      },
      action: { findMany: async () => [{ id: 1n }] },
      externalIdentifier: {
        findMany: async () => [{ module: 'base', name: 'menu_apps', recordId: 1n }],
      },
    });

    const tree = await service.loadMenus();

    expect(tree.root).toEqual({
      id: 'root',
      name: 'Odoo',
      children: [1],
      appID: null,
      actionID: null,
      xmlid: null,
    });
    expect(tree['1']).toEqual({
      id: 1,
      name: 'Apps',
      children: [2],
      appID: 1,
      actionID: 1,
      xmlid: 'base.menu_apps',
    });
    expect(tree['2']).toEqual({
      id: 2,
      name: 'Contacts',
      children: [],
      appID: 1,
      actionID: null,
      xmlid: null,
    });
  });

  test('hides a role-restricted menu from anonymous callers and shows it to members', async () => {
    const menu = {
      findMany: async () => [
        {
          id: 1n,
          name: { en_US: 'Settings' },
          parentId: null,
          actionReference: 'ir.actions.client,1',
          roles: [{ roleId: 5n }],
        },
      ],
    };
    const service = serviceWith({
      menu,
      action: { findMany: async () => [{ id: 1n }] },
      externalIdentifier: { findMany: async () => [] },
      userRole: { findMany: async () => [{ roleId: 5n }] },
      roleInheritance: { findMany: async () => [] },
    });

    expect((await service.loadMenus())['1']).toBeUndefined();
    expect((await service.loadMenus({ userId: 7n }))['1']?.name).toBe('Settings');
  });

  test('drops a menu whose action record no longer exists', async () => {
    const service = serviceWith({
      menu: {
        findMany: async () => [
          {
            id: 1n,
            name: { en_US: 'Gone' },
            parentId: null,
            actionReference: 'ir.actions.client,9',
            roles: [],
          },
        ],
      },
      action: { findMany: async () => [] },
      externalIdentifier: { findMany: async () => [] },
    });

    expect((await service.loadMenus())['1']).toBeUndefined();
  });
});

describe('WebService.translations', () => {
  test('reads the language parameters from res.lang', async () => {
    const service = serviceWith({
      language: {
        findUnique: async () => ({
          direction: 'ltr',
          dateFormat: '%m/%d/%Y',
          timeFormat: '%H:%M:%S',
          weekStart: '7',
          grouping: '[3,0]',
          decimalPoint: '.',
          thousandsSeparator: ',',
        }),
      },
    });

    expect(await service.translations('en_US')).toEqual({
      hash: '',
      modules: {},
      multi_lang: false,
      lang_parameters: {
        direction: 'ltr',
        date_format: '%m/%d/%Y',
        time_format: '%H:%M:%S',
        short_time_format: '%H:%M',
        week_start: 7,
        grouping: '[3,0]',
        decimal_point: '.',
        thousands_sep: ',',
      },
    });
  });

  test('falls back to the English defaults when res.lang is empty', async () => {
    const service = serviceWith({ language: { findUnique: async () => null } });
    const payload = await service.translations();
    expect(payload.lang_parameters.week_start).toBe(7);
    expect(payload.modules).toEqual({});
  });
});

describe('WebService.loadAction', () => {
  test('a client action keeps the home action shape', async () => {
    const service = serviceWith({
      action: {
        findUnique: async () => ({
          id: 1n,
          name: { en_US: 'Home' },
          type: 'ir.actions.client',
          help: null,
          client: { tag: 'home', target: null, context: '{}', paramsStore: null },
          window: null,
        }),
      },
    });

    expect(await service.loadAction(1)).toEqual({
      id: 1,
      type: 'ir.actions.client',
      tag: 'home',
      name: 'Home',
    });
  });

  test('a window action carries views, domain and context', async () => {
    const service = serviceWith({
      action: {
        findUnique: async () => ({
          id: 3n,
          name: { en_US: 'Partners' },
          type: 'ir.actions.act_window',
          help: null,
          client: null,
          window: {
            modelName: 'res.partner',
            viewMode: 'list,form',
            viewId: null,
            domain: '[]',
            context: "{'lang': 'en_US'}",
            target: 'current',
            limit: 80,
            viewModes: [
              { viewId: 4n, viewMode: 'list' },
              { viewId: null, viewMode: 'form' },
            ],
          },
        }),
      },
    });

    expect(await service.loadAction(3)).toEqual({
      id: 3,
      type: 'ir.actions.act_window',
      name: 'Partners',
      res_model: 'res.partner',
      view_mode: 'list,form',
      views: [
        [4, 'list'],
        [false, 'form'],
      ],
      domain: [],
      context: "{'lang': 'en_US'}",
      target: 'current',
      limit: 80,
    });
  });

  test('an unknown action is a 404', async () => {
    const service = serviceWith({ action: { findUnique: async () => null } });
    await expect(service.loadAction(99)).rejects.toThrow('No action 99');
  });
});

describe('WebService.callKw', () => {
  test('has_group follows implied groups and rejects unknown xmlids', async () => {
    const service = serviceWith({
      user: { findUnique: async () => ({ id: 7n }) },
      externalIdentifier: {
        findUnique: async ({ where }: { where: { module_name: { name: string } } }) =>
          where.module_name.name === 'group_system'
            ? { modelName: 'res.groups', recordId: 6n }
            : null,
      },
      userRole: { findMany: async () => [{ roleId: 5n }] },
      roleInheritance: { findMany: async () => [{ impliedRoleId: 6n }] },
    });

    expect(
      await service.callKw({
        model: 'res.users',
        method: 'has_group',
        args: [7, 'base.group_system'],
      }),
    ).toBe(true);
    expect(
      await service.callKw({
        model: 'res.users',
        method: 'has_group',
        args: [7, 'base.group_missing'],
      }),
    ).toBe(false);
  });

  test('a currency read projects the requested fields with the latest rate', async () => {
    const service = serviceWith({
      currency: {
        findMany: async () => [
          {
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
          },
        ],
      },
      currencyRate: {
        findMany: async () => [
          { currencyId: 2n, rate: 0.5, effectiveDate: new Date('2026-01-02T00:00:00Z') },
        ],
      },
    });

    expect(
      await service.callKw({
        model: 'res.currency',
        method: 'read',
        args: [[2], ['inverse_rate', 'rate_date']],
      }),
    ).toEqual([{ id: 2, inverse_rate: 2, rate_date: '2026-01-02' }]);
  });

  test('a company search_read filters with the domain and projects fields', async () => {
    const company = {
      id: 1n,
      name: 'My Company',
      active: true,
      sequence: 1,
      currency: { id: 2n, code: 'USD' },
      partner: { id: 3n, name: 'My Company', country: null },
      parent: null,
      children: [{ id: 4n }],
      email: null,
      phone: null,
    };
    const service = serviceWith({
      company: { findMany: async () => [company] },
    });

    const records = (await service.callKw({
      model: 'res.company',
      method: 'search_read',
      args: [[['name', '=', 'My Company']], ['id', 'name', 'child_ids']],
    })) as Record<string, unknown>[];

    expect(records).toEqual([{ id: 1, name: 'My Company', child_ids: [4] }]);
  });

  test('an unexposed model method fails loudly', async () => {
    const service = serviceWith({});
    await expect(service.callKw({ model: 'res.partner', method: 'read' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
