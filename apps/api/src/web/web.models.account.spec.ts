import { BadRequestException } from '@nestjs/common';
import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const accountRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  name: { en_US: 'Cash' },
  codeStore: { '1': '101000' },
  accountType: 'asset_cash',
  active: true,
  reconcile: false,
  nonTrade: false,
  note: null,
  currency: { id: 2n, code: 'USD' },
  accountAccountCompanies: [{ resCompanyId: 1n }, { resCompanyId: 2n }],
  ...overrides,
});

// Odoo 20: account.account reads through the generic model surface.
describe('account.account adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ accountAccount: { findMany: async () => [accountRow()] } });
    expect(
      await callModel(prisma, {
        model: 'account.account',
        method: 'read',
        args: [
          [10],
          ['name', 'code', 'display_name', 'account_type', 'currency_id', 'company_ids'],
        ],
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Cash',
        code: '101000',
        display_name: '101000 Cash',
        account_type: 'asset_cash',
        currency_id: [2, 'USD'],
        company_ids: [1, 2],
      },
    ]);
  });

  test('display_name falls back to name when code is absent', async () => {
    const prisma = prismaWith({
      accountAccount: {
        findMany: async () => [accountRow({ codeStore: null, name: { en_US: 'Misc' } })],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.account',
      method: 'read',
      args: [[10], ['name', 'code', 'display_name']],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({ id: 10, name: 'Misc', code: false, display_name: 'Misc' });
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      accountAccount: {
        findMany: async () => [
          accountRow({ id: 10n, name: { en_US: 'Cash' }, accountType: 'asset_cash' }),
          accountRow({
            id: 11n,
            name: { en_US: 'Sales' },
            codeStore: { '1': '400000' },
            accountType: 'income',
            currency: null,
            accountAccountCompanies: [{ resCompanyId: 1n }],
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.account',
      method: 'search_read',
      args: [],
      kwargs: {
        domain: [['account_type', '=', 'income']],
        fields: ['name', 'code', 'currency_id'],
      },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, name: 'Sales', code: '400000', currency_id: false }]);
  });

  test('a write on account.account is rejected (read-only)', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'account.account',
        method: 'write',
        args: [[10], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
