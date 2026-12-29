import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const clearingRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: 'ABA Routing Number',
  country: { id: 2n, name: { en_US: 'United States' }, code: 'US' },
  ...overrides,
});

const bankRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  active: true,
  accountNumber: 'BE68 5390 0754 7034',
  sanitizedAccountNumber: 'BE68539007547034',
  holderName: 'Alice',
  partner: { id: 5n, name: 'Alice' },
  allowOutgoingPayment: true,
  bankName: 'BNP Paribas',
  street: '1 Main Street',
  street2: null,
  postalCode: '1000',
  city: 'Brussels',
  region: null,
  country: { id: 3n, name: { en_US: 'Belgium' }, code: 'BE' },
  bankBic: 'GEBABEBB',
  clearingLabel: { id: 1n, name: 'IBAN' },
  clearingNumber: null,
  sequence: 10,
  company: { id: 1n, name: 'My Company' },
  note: 'Main account',
  ...overrides,
});

// Odoo 20: bank models served through the generic model surface.
describe('clearing.label adapter', () => {
  test('read projects the label fields with Odoo names', async () => {
    const prisma = prismaWith({ clearingLabel: { findMany: async () => [clearingRow()] } });
    expect(
      await callModel(prisma, {
        model: 'clearing.label',
        method: 'read',
        args: [[1], ['name', 'display_name', 'country_id', 'country_code']],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'ABA Routing Number',
        display_name: 'ABA Routing Number',
        country_id: [2, 'United States'],
        country_code: 'US',
      },
    ]);
  });

  test('name_search finds a label by name', async () => {
    const prisma = prismaWith({
      clearingLabel: {
        findMany: async () => [clearingRow(), clearingRow({ id: 2n, name: 'IBAN' })],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'clearing.label',
        method: 'name_search',
        args: [],
        kwargs: { name: 'aba' },
      }),
    ).toEqual([[1, 'ABA Routing Number']]);
  });
});

describe('res.partner.bank adapter', () => {
  test('read projects the account fields with Odoo names', async () => {
    const prisma = prismaWith({ partnerBankAccount: { findMany: async () => [bankRow()] } });
    expect(
      await callModel(prisma, {
        model: 'res.partner.bank',
        method: 'read',
        args: [
          [10],
          [
            'account_number',
            'display_name',
            'partner_id',
            'bank_name',
            'bank_bic',
            'clearing_label_id',
            'country_id',
            'allow_out_payment',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 10,
        account_number: 'BE68 5390 0754 7034',
        display_name: 'BE68 5390 0754 7034 - BNP Paribas',
        partner_id: [5, 'Alice'],
        bank_name: 'BNP Paribas',
        bank_bic: 'GEBABEBB',
        clearing_label_id: [1, 'IBAN'],
        country_id: [3, 'Belgium'],
        allow_out_payment: true,
      },
    ]);
  });

  test('display_name falls back to the account number without a bank name', async () => {
    const prisma = prismaWith({
      partnerBankAccount: { findMany: async () => [bankRow({ bankName: null })] },
    });
    const records = (await callModel(prisma, {
      model: 'res.partner.bank',
      method: 'read',
      args: [[10], ['display_name']],
    })) as Record<string, unknown>[];
    expect(records[0]?.display_name).toBe('BE68 5390 0754 7034');
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      partnerBankAccount: {
        findMany: async () => [
          bankRow({ id: 10n, accountNumber: 'ACC-1', bankName: null }),
          bankRow({ id: 11n, accountNumber: 'ACC-2', bankName: null }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'res.partner.bank',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['id', '=', 11]], fields: ['account_number'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, account_number: 'ACC-2' }]);
  });
});
