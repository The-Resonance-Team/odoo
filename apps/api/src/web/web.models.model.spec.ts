import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const modelRow = (id: bigint, technicalName: string, label: string, overrides = {}) => ({
  id,
  name: { en_US: label },
  technicalName,
  isTransient: false,
  isAbstract: false,
  state: 'base',
  ...overrides,
});

const metadata = (rows: ReturnType<typeof modelRow>[]) => ({
  modelMetadata: {
    findMany: async () => rows,
  },
});

// Odoo 20: ir.model reads and the helpers of the model selector.
describe('ir.model adapter', () => {
  test('read projects the model technical name and label', async () => {
    const prisma = prismaWith(metadata([modelRow(9n, 'res.partner', 'Contact')]));
    expect(
      await callModel(prisma, {
        model: 'ir.model',
        method: 'read',
        args: [[9], ['model', 'display_name', 'transient']],
      }),
    ).toEqual([{ id: 9, model: 'res.partner', display_name: 'Contact', transient: false }]);
  });

  test('search returns the ids of the domain, not records', async () => {
    const prisma = prismaWith(
      metadata([modelRow(9n, 'res.partner', 'Contact'), modelRow(11n, 'res.company', 'Company')]),
    );
    expect(
      await callModel(prisma, {
        model: 'ir.model',
        method: 'search',
        args: [[['model', '=', 'res.company']], 0, 1],
      }),
    ).toEqual([11]);
  });

  test('display_name_for keeps the requested order and drops unknown models', async () => {
    const prisma = prismaWith(
      metadata([modelRow(9n, 'res.partner', 'Contact'), modelRow(11n, 'res.company', 'Company')]),
    );
    expect(
      await callModel(prisma, {
        model: 'ir.model',
        method: 'display_name_for',
        args: [['res.company', 'res.missing', 'res.partner']],
      }),
    ).toEqual([
      { id: 11, model: 'res.company', display_name: 'Company' },
      { id: 9, model: 'res.partner', display_name: 'Contact' },
    ]);
  });

  test('get_available_models skips transient and abstract models', async () => {
    const prisma = prismaWith(
      metadata([
        modelRow(9n, 'res.partner', 'Contact'),
        modelRow(10n, 'base_import.import', 'Import', { isTransient: true }),
        modelRow(12n, 'ir.actions.actions', 'Actions', { isAbstract: true }),
      ]),
    );
    expect(await callModel(prisma, { model: 'ir.model', method: 'get_available_models' })).toEqual([
      { id: 9, model: 'res.partner', display_name: 'Contact' },
    ]);
  });
});
