import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const aliasRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  aliasName: 'jobs',
  aliasFullName: 'jobs@example.com',
  aliasDefaults: '{}',
  aliasForceThreadId: null,
  aliasParentThreadId: 42,
  aliasContact: 'everyone',
  aliasIncomingLocal: false,
  aliasStatus: 'valid',
  aliasDomain: { id: 2n, name: 'example.com' },
  aliasModel: { id: 99n, technicalName: 'crm.lead', name: { en_US: 'Lead/Opportunity' } },
  aliasParentModel: { id: 77n, technicalName: 'crm.team', name: { en_US: 'Sales Team' } },
  ...overrides,
});

// Odoo 20: mail.alias reads (mail_alias.py) used by alias configuration forms.
describe('mail.alias adapter', () => {
  test('read projects Odoo field names and many2one pairs', async () => {
    const prisma = prismaWith({
      mailAlias: { findMany: async () => [aliasRow()] },
    });

    expect(
      await callModel(prisma, {
        model: 'mail.alias',
        method: 'read',
        args: [
          [7],
          [
            'alias_name',
            'alias_full_name',
            'alias_domain_id',
            'alias_domain',
            'alias_model_id',
            'alias_defaults',
            'alias_contact',
            'alias_parent_model_id',
            'alias_parent_thread_id',
            'alias_status',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        alias_name: 'jobs',
        alias_full_name: 'jobs@example.com',
        alias_domain_id: [2, 'example.com'],
        alias_domain: 'example.com',
        alias_model_id: [99, 'Lead/Opportunity'],
        alias_defaults: '{}',
        alias_contact: 'everyone',
        alias_parent_model_id: [77, 'Sales Team'],
        alias_parent_thread_id: 42,
        alias_status: 'valid',
      },
    ]);
  });

  test('search_read filters by alias_name and returns empty many2ones as false', async () => {
    const prisma = prismaWith({
      mailAlias: {
        findMany: async () => [
          aliasRow({ id: 7n, aliasName: 'jobs' }),
          aliasRow({
            id: 8n,
            aliasName: 'info',
            aliasFullName: null,
            aliasDomain: null,
            aliasParentModel: null,
            aliasParentThreadId: null,
            aliasForceThreadId: 15,
            aliasStatus: null,
            aliasIncomingLocal: null,
          }),
        ],
      },
    });

    const records = (await callModel(prisma, {
      model: 'mail.alias',
      method: 'search_read',
      args: [[['alias_name', '=', 'info']]],
      kwargs: {
        fields: [
          'alias_name',
          'alias_domain_id',
          'alias_parent_model_id',
          'alias_force_thread_id',
          'alias_status',
        ],
      },
    })) as Record<string, unknown>[];

    expect(records).toEqual([
      {
        id: 8,
        alias_name: 'info',
        alias_domain_id: false,
        alias_parent_model_id: false,
        alias_force_thread_id: 15,
        alias_status: false,
      },
    ]);
  });
});
