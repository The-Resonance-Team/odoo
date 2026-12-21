import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

// Odoo 20: the model methods the webclient calls outside the read surface.
describe('callModel model methods', () => {
  test('res.users.action_get loads the preferences action by xmlid', async () => {
    const prisma = prismaWith({
      externalIdentifier: {
        findUnique: async () => ({ modelName: 'ir.actions.act_window', recordId: 3n }),
      },
      action: {
        findUnique: async () => ({
          id: 3n,
          name: { en_US: 'My Profile' },
          type: 'ir.actions.act_window',
          help: null,
          client: null,
          window: {
            modelName: 'res.users',
            viewMode: 'form',
            viewId: null,
            domain: '[]',
            context: {},
            target: 'current',
            limit: null,
            viewModes: [{ viewId: 4n, viewMode: 'form' }],
          },
        }),
      },
    });
    expect(await callModel(prisma, { model: 'res.users', method: 'action_get', args: [] })).toEqual(
      {
        id: 3,
        type: 'ir.actions.act_window',
        name: 'My Profile',
        res_model: 'res.users',
        view_mode: 'form',
        views: [[4, 'form']],
        domain: [],
        context: {},
        target: 'current',
      },
    );
  });

  test('get_formview_id is the default False', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'res.partner',
        method: 'get_formview_id',
        args: [[5]],
      }),
    ).toBe(false);
  });

  test('get_record_default_action opens the record in a form view', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'res.partner',
        method: 'get_record_default_action',
        args: [[5]],
        kwargs: { context: { lang: 'en_US' } },
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'res.partner',
      views: [[false, 'form']],
      target: 'current',
      res_id: 5,
      context: { lang: 'en_US' },
    });
  });
});
