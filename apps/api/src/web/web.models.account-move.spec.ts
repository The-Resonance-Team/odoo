import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const moveRow = (overrides: Record<string, unknown> = {}) => ({
  id: 42n,
  name: 'INV/2026/0001',
  ref: 'SO001',
  date: new Date('2026-04-01T00:00:00Z'),
  invoiceDate: new Date('2026-04-01T00:00:00Z'),
  invoiceDateDue: new Date('2026-04-30T00:00:00Z'),
  state: 'posted',
  moveType: 'out_invoice',
  paymentState: 'not_paid',
  journal: { id: 7n, name: 'Customer Invoices' },
  company: { id: 1n, name: 'Acme' },
  partner: { id: 5n, name: 'Alice' },
  commercialPartner: { id: 5n, name: 'Alice' },
  currency: { id: 2n, code: 'USD' },
  invoicePaymentTerm: { id: 3n, name: '30 Days' },
  invoiceUser: { id: 9n, partner: { name: 'Salesperson' } },
  amountUntaxed: 100,
  amountTax: 10,
  amountTotal: 110,
  amountResidual: 110,
  ...overrides,
});

// Odoo 20: account.move reads through the generic model surface.
describe('account.move adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ accountMove: { findMany: async () => [moveRow()] } });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'read',
        args: [
          [42],
          [
            'name',
            'display_name',
            'ref',
            'date',
            'state',
            'move_type',
            'partner_id',
            'journal_id',
            'currency_id',
            'amount_total',
            'amount_residual',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 42,
        name: 'INV/2026/0001',
        display_name: 'INV/2026/0001',
        ref: 'SO001',
        date: '2026-04-01',
        state: 'posted',
        move_type: 'out_invoice',
        partner_id: [5, 'Alice'],
        journal_id: [7, 'Customer Invoices'],
        currency_id: [2, 'USD'],
        amount_total: 110,
        amount_residual: 110,
      },
    ]);
  });

  test('draft move without a number uses * as display_name', async () => {
    const prisma = prismaWith({
      accountMove: {
        findMany: async () => [
          moveRow({
            name: null,
            ref: null,
            state: 'draft',
            paymentState: null,
            invoiceDate: null,
            invoiceDateDue: null,
            partner: null,
            commercialPartner: null,
            company: null,
            invoicePaymentTerm: null,
            invoiceUser: null,
            amountUntaxed: null,
            amountTax: null,
            amountTotal: null,
            amountResidual: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.move',
      method: 'read',
      args: [[42], ['name', 'display_name', 'partner_id', 'amount_total', 'invoice_date']],
    })) as Record<string, unknown>[];
    expect(records[0]).toEqual({
      id: 42,
      name: false,
      display_name: '*',
      partner_id: false,
      amount_total: 0,
      invoice_date: false,
    });
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      accountMove: {
        findMany: async () => [
          moveRow({ id: 1n, name: 'INV/2026/0001', moveType: 'out_invoice' }),
          moveRow({ id: 2n, name: 'BILL/2026/0001', moveType: 'in_invoice', ref: 'BILL-1' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'account.move',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['move_type', '=', 'in_invoice']], fields: ['name', 'move_type'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'BILL/2026/0001', move_type: 'in_invoice' }]);
  });

  test('name_search returns id/name pairs for the autocomplete', async () => {
    const prisma = prismaWith({
      accountMove: {
        findMany: async () => [
          moveRow({ id: 1n, name: 'INV/2026/0001' }),
          moveRow({ id: 2n, name: 'BILL/2026/0001' }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'name_search',
        args: [],
        kwargs: { name: 'bill' },
      }),
    ).toEqual([[2, 'BILL/2026/0001']]);
  });
});
