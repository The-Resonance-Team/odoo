import { describe, expect, test } from 'bun:test';

import { serviceWith } from './web.spec-support';

// Odoo 20: ir.ui.menu.load_menus (ir_ui_menu.py).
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

// Odoo 20: ir.http._get_translations_for_webclient (ir_http.py).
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

// Odoo 20: /web/webclient/version_info (webclient.py), pinged by the home action.
describe('WebService.versionInfo', () => {
  test('reports the rewrite server version', () => {
    const service = serviceWith({});
    expect(service.versionInfo()).toEqual({
      server_version: '20.0',
      server_version_info: [20, 0, 0, 'final', 0, ''],
      server_serie: '20.0',
    });
  });
});

// Odoo 20: actions load (ir_actions.py) as consumed by the webclient action service.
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
