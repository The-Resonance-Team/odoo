import { describe, expect, test } from 'bun:test';

import { serviceWith } from './web.spec-support';

/** One action row as findAction includes it. */
function actionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 3n,
    name: { en_US: 'Contacts' },
    type: 'ir.actions.act_window',
    help: null,
    path: 'contacts',
    client: null,
    window: {
      modelName: 'res.partner',
      viewMode: 'list,form',
      viewId: null,
      domain: '[]',
      context: '{}',
      target: 'current',
      limit: null,
      viewModes: [],
    },
    ...overrides,
  };
}

// Odoo 20: /web/action/load action_id forms (web/controllers/action.py:load).
describe('WebService.loadAction action_id forms', () => {
  test('an xmlid resolves through ir.model.data to the action', async () => {
    const service = serviceWith({
      externalIdentifier: {
        findUnique: async ({ where }: { where: { module_name: { module: string } } }) =>
          where.module_name.module === 'base'
            ? { modelName: 'ir.actions.act_window', recordId: 3n }
            : null,
      },
      action: { findUnique: async () => actionRow() },
    });

    expect(await service.loadAction('base.action_partner_form')).toMatchObject({
      id: 3,
      type: 'ir.actions.act_window',
      res_model: 'res.partner',
    });
  });

  test('an xmlid of a non-action record is a 404', async () => {
    const service = serviceWith({
      externalIdentifier: {
        findUnique: async () => ({ modelName: 'res.partner', recordId: 5n }),
      },
    });

    await expect(service.loadAction('base.partner_root')).rejects.toThrow(
      'No action base.partner_root',
    );
  });

  test('a path string searches the action path and keeps it in the dict', async () => {
    const service = serviceWith({
      action: {
        findFirst: async ({ where }: { where: { path: string } }) =>
          where.path === 'contacts' ? actionRow() : null,
      },
    });

    expect(await service.loadAction('contacts')).toMatchObject({
      id: 3,
      path: 'contacts',
      res_model: 'res.partner',
    });
  });

  test('an unknown path is a 404', async () => {
    const service = serviceWith({ action: { findFirst: async () => null } });

    await expect(service.loadAction('missing')).rejects.toThrow('No action missing');
  });
});

// Odoo 20: /web/action/run (web/controllers/action.py:run).
describe('WebService.runAction', () => {
  test("an action the rewrite cannot run answers Odoo's False", () => {
    const service = serviceWith({});

    expect(service.runAction(99, { active_id: 1 })).toBe(false);
  });
});
