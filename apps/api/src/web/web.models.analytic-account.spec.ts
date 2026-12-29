import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const analyticRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: { en_US: 'Project X' },
  code: 'PX',
  active: true,
  plan: { id: 2n, name: { en_US: 'Projects' }, color: 4 },
  rootPlan: { id: 1n, name: { en_US: 'Default' } },
  company: { id: 3n, name: 'Acme', currency: { id: 1n, code: 'USD' } },
  partner: {
    id: 5n,
    name: 'Bob',
    commercialPartner: { id: 5n, name: 'Bob' },
  },
  ...overrides,
});

// Odoo 20: account.analytic.account reads through the generic model surface.
describe('account.analytic.account adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({
      accountAnalyticAccount: { findMany: async () => [analyticRow()] },
    });
    expect(
      await callModel(prisma, {
        model: 'account.analytic.account',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'display_name',
            'code',
            'active',
            'plan_id',
            'root_plan_id',
            'company_id',
            'partner_id',
            'color',
            'currency_id',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'Project X',
        display_name: '[PX] Project X - Bob',
        code: 'PX',
        active: true,
        plan_id: [2, 'Projects'],
        root_plan_id: [1, 'Default'],
        company_id: [3, 'Acme'],
        partner_id: [5, 'Bob'],
        color: 4,
        currency_id: [1, 'USD'],
      },
    ]);
  });

  test('display_name falls back to name and omits missing parts', async () => {
    const prisma = prismaWith({
      accountAnalyticAccount: {
        findMany: async () => [
          analyticRow({
            code: null,
            partner: null,
            company: null,
            rootPlan: null,
            plan: { id: 2n, name: { en_US: 'Projects' }, color: null },
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.analytic.account',
      method: 'read',
      args: [
        [7],
        ['display_name', 'company_id', 'partner_id', 'root_plan_id', 'color', 'currency_id'],
      ],
    })) as Record<string, unknown>[];
    expect(records[0]?.display_name).toBe('Project X');
    expect(records[0]?.company_id).toBe(false);
    expect(records[0]?.partner_id).toBe(false);
    expect(records[0]?.root_plan_id).toBe(false);
    expect(records[0]?.color).toBe(0);
    expect(records[0]?.currency_id).toBe(false);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      accountAnalyticAccount: {
        findMany: async () => [
          analyticRow({ id: 7n, name: { en_US: 'Project X' }, code: 'PX' }),
          analyticRow({ id: 8n, name: { en_US: 'Operations' }, code: 'OPS' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.analytic.account',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['code', '=', 'OPS']], fields: ['name', 'code'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 8, name: 'Operations', code: 'OPS' }]);
  });

  test('name_search matches by name and returns id/name pairs', async () => {
    const prisma = prismaWith({
      accountAnalyticAccount: {
        findMany: async () => [
          analyticRow({ id: 7n, name: { en_US: 'Project X' }, code: 'PX' }),
          analyticRow({ id: 8n, name: { en_US: 'Operations' }, code: 'OPS', partner: null }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'account.analytic.account',
        method: 'name_search',
        args: [],
        kwargs: { name: 'opera' },
      }),
    ).toEqual([[8, 'Operations']]);
  });

  test('a write is rejected because the model is read-only', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'account.analytic.account',
        method: 'write',
        args: [[7], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
