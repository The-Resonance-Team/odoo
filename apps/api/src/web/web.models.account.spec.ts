import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const journalRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  name: { en_US: 'Customer Invoices' },
  code: 'INV',
  type: 'sale',
  active: true,
  sequence: 5,
  company: { id: 1n, name: 'My Company' },
  currency: { id: 2n, code: 'USD' },
  defaultAccount: { id: 100n, name: { en_US: 'Accounts Receivable' } },
  ...overrides,
});

const taxRow = (overrides: Record<string, unknown> = {}) => ({
  id: 20n,
  name: { en_US: 'VAT 15%' },
  typeTaxUse: 'sale',
  amountType: 'percent',
  amount: 15,
  active: true,
  company: { id: 1n, name: 'My Company' },
  country: { id: 3n, name: { en_US: 'Vietnam' } },
  taxScope: 'consu',
  sequence: 1,
  description: { en_US: '<p>VAT</p>' },
  invoiceLabel: { en_US: 'VAT 15%' },
  priceIncludeOverride: null,
  includeBaseAmount: false,
  isBaseAffected: true,
  ...overrides,
});

// Odoo 20: account.journal and account.tax reads through the generic model surface.
describe('account.journal adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ accountJournal: { findMany: async () => [journalRow()] } });
    expect(
      await callModel(prisma, {
        model: 'account.journal',
        method: 'read',
        args: [[10], ['name', 'display_name', 'code', 'type', 'company_id', 'currency_id']],
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Customer Invoices',
        display_name: 'Customer Invoices',
        code: 'INV',
        type: 'sale',
        company_id: [1, 'My Company'],
        currency_id: [2, 'USD'],
      },
    ]);
  });

  test('search_read filters by type and projects fields', async () => {
    const prisma = prismaWith({
      accountJournal: {
        findMany: async () => [
          journalRow({ id: 10n, type: 'sale', code: 'INV' }),
          journalRow({
            id: 11n,
            name: { en_US: 'Vendor Bills' },
            code: 'BILL',
            type: 'purchase',
            defaultAccount: null,
            currency: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.journal',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['type', '=', 'purchase']], fields: ['name', 'code', 'currency_id'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, name: 'Vendor Bills', code: 'BILL', currency_id: false }]);
  });

  test('default_account_id is a many2one tuple or false', async () => {
    const prisma = prismaWith({
      accountJournal: {
        findMany: async () => [journalRow(), journalRow({ id: 12n, code: 'MISC', defaultAccount: null })],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.journal',
      method: 'read',
      args: [[10, 12], ['default_account_id']],
    })) as Record<string, unknown>[];
    expect(records).toEqual([
      { id: 10, default_account_id: [100, 'Accounts Receivable'] },
      { id: 12, default_account_id: false },
    ]);
  });
});

describe('account.tax adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ accountTax: { findMany: async () => [taxRow()] } });
    expect(
      await callModel(prisma, {
        model: 'account.tax',
        method: 'read',
        args: [[20], ['name', 'type_tax_use', 'amount_type', 'amount', 'company_id', 'country_id']],
      }),
    ).toEqual([
      {
        id: 20,
        name: 'VAT 15%',
        type_tax_use: 'sale',
        amount_type: 'percent',
        amount: 15,
        company_id: [1, 'My Company'],
        country_id: [3, 'Vietnam'],
      },
    ]);
  });

  test('search_read filters by type_tax_use and projects fields', async () => {
    const prisma = prismaWith({
      accountTax: {
        findMany: async () => [
          taxRow({ id: 20n, typeTaxUse: 'sale' }),
          taxRow({
            id: 21n,
            name: { en_US: 'Purchase VAT 10%' },
            typeTaxUse: 'purchase',
            amount: 10,
            taxScope: null,
            description: null,
            invoiceLabel: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.tax',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['type_tax_use', '=', 'purchase']], fields: ['name', 'amount', 'tax_scope'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 21, name: 'Purchase VAT 10%', amount: 10, tax_scope: false }]);
  });

  test('fields_get exposes the declared field metadata', async () => {
    const prisma = prismaWith({});
    const fields = (await callModel(prisma, {
      model: 'account.tax',
      method: 'fields_get',
      args: [
        ['name', 'amount_type', 'company_id'],
        ['type', 'relation'],
      ],
    })) as Record<string, Record<string, unknown>>;
    expect(fields).toEqual({
      name: { type: 'char' },
      amount_type: { type: 'selection' },
      company_id: { type: 'many2one', relation: 'res.company' },
    });
  });
});
