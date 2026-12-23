import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { serviceWith } from './web.spec-support';

/** One ir.actions row as findAction includes it. */
function actionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    name: { en_US: 'Home' },
    type: 'ir.actions.client',
    help: null,
    path: null,
    client: { tag: 'home', target: null, context: '{}', paramsStore: null },
    window: null,
    ...overrides,
  };
}

/** A window action row with the given view modes. */
function windowRow(
  viewMode: string,
  viewModes: { viewId: bigint | null; viewMode: string }[] = [],
) {
  return actionRow({
    id: 3n,
    name: { en_US: 'Partners' },
    type: 'ir.actions.act_window',
    client: null,
    window: {
      modelName: 'res.company',
      viewMode,
      viewId: null,
      domain: '[]',
      context: '{}',
      target: 'current',
      limit: null,
      viewModes,
    },
  });
}

/** One res.company record for the record-name read. */
const company = {
  id: 1n,
  name: 'My Company',
  active: true,
  sequence: 1,
  currency: null,
  partner: null,
  parent: null,
  children: [],
};

// Odoo 20: /web/action/load_breadcrumbs (web/controllers/action.py).
describe('WebService.loadBreadcrumbs', () => {
  test('a record entry reads the record display name', async () => {
    const service = serviceWith({
      action: { findUnique: async () => windowRow('list,form') },
      company: { findMany: async () => [company] },
    });

    expect(await service.loadBreadcrumbs([{ action: 3, resId: 1 }])).toEqual([
      { display_name: 'My Company' },
    ]);
  });

  test('a new record is named New without a read', async () => {
    const service = serviceWith({ action: { findUnique: async () => windowRow('form') } });

    expect(await service.loadBreadcrumbs([{ action: 3, resId: 'new' }])).toEqual([
      { display_name: 'New' },
    ]);
  });

  test('a model entry without an action reads the record too', async () => {
    const service = serviceWith({ company: { findMany: async () => [company] } });

    expect(await service.loadBreadcrumbs([{ model: 'res.company', resId: 1 }])).toEqual([
      { display_name: 'My Company' },
    ]);
  });

  test('a missing record answers the error entry', async () => {
    const service = serviceWith({
      action: { findUnique: async () => windowRow('list') },
      company: { findMany: async () => [] },
    });

    expect(await service.loadBreadcrumbs([{ action: 3, resId: 99 }])).toEqual([
      { error: 'Record does not exist or has been deleted.' },
    ]);
  });

  test('a window action with a multi-record view keeps its name', async () => {
    const service = serviceWith({ action: { findUnique: async () => windowRow('list,form') } });

    expect(await service.loadBreadcrumbs([{ action: 3 }])).toEqual([{ display_name: 'Partners' }]);
  });

  test('a window action with only form/search views has no display name', async () => {
    const service = serviceWith({ action: { findUnique: async () => windowRow('form,search') } });

    expect(await service.loadBreadcrumbs([{ action: 3 }])).toEqual([{ display_name: null }]);
  });

  test('a client action is named by its action name', async () => {
    const service = serviceWith({ action: { findUnique: async () => actionRow() } });

    expect(await service.loadBreadcrumbs([{ action: 1 }])).toEqual([{ display_name: 'Home' }]);
  });

  test('a repeated client action cannot restore the next controller', async () => {
    const service = serviceWith({ action: { findUnique: async () => actionRow() } });

    expect(await service.loadBreadcrumbs([{ action: 1 }, { action: 1 }])).toEqual([
      { error: "Client actions don't have multi-record views" },
      { display_name: 'Home' },
    ]);
  });

  test("a server action without a path answers Odoo's restore error", async () => {
    const service = serviceWith({
      action: { findUnique: async () => actionRow({ type: 'ir.actions.server', client: null }) },
    });

    expect(await service.loadBreadcrumbs([{ action: 1 }])).toEqual([
      { error: 'A server action must have a path to be restored' },
    ]);
  });

  test('a server action with a path is a documented gap, never run', async () => {
    const service = serviceWith({
      action: {
        findUnique: async () =>
          actionRow({ type: 'ir.actions.server', client: null, path: 'web/server' }),
      },
    });

    expect(await service.loadBreadcrumbs([{ action: 1 }])).toEqual([
      { error: 'Server actions are not run by the rewrite' },
    ]);
  });

  test('a missing action answers its error entry', async () => {
    const service = serviceWith({ action: { findUnique: async () => null } });

    expect(await service.loadBreadcrumbs([{ action: 99 }])).toEqual([{ error: 'No action 99' }]);
  });

  test('an entry with neither action nor model is a bad request', async () => {
    const service = serviceWith({});

    await expect(service.loadBreadcrumbs([{}])).rejects.toBeInstanceOf(BadRequestException);
  });

  test('a model entry without a record id is a bad request', async () => {
    const service = serviceWith({});

    await expect(service.loadBreadcrumbs([{ model: 'res.company' }])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
