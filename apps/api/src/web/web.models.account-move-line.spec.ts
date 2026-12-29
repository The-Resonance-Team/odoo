import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

/** Decimal-like objects exercise numeric wire conversion, not string passthrough. */
const decimal = (value: string) => ({ toString: () => value });

const lineRow = (overrides: Record<string, unknown> = {}) => ({
  id: 41n,
  name: 'Consulting',
  move: { id: 10n, name: 'INV/2026/001' },
  moveName: 'INV/2026/001',
  journal: { id: 4n, name: { en_US: 'Sales', vi_VN: 'Bán hàng' } },
  company: { id: 1n, name: 'Acme' },
  companyCurrency: { id: 3n, code: 'EUR' },
  currency: { id: 2n, code: 'USD' },
  account: { id: 8n, name: { en_US: 'Receivable' } },
  partner: { id: 17n, name: 'Alice' },
  // PostgreSQL @db.Date values are represented as UTC midnight timestamps.
  date: new Date('2026-01-02T00:00:00Z'),
  invoiceDate: new Date('2026-01-01T00:00:00Z'),
  dateMaturity: new Date('2026-02-01T00:00:00Z'),
  ref: 'PO42',
  sequence: 2,
  parentState: 'posted',
  displayType: 'payment_term',
  debit: decimal('125.50'),
  credit: decimal('0'),
  balance: decimal('125.50'),
  amountCurrency: decimal('150.60'),
  amountResidual: decimal('25.10'),
  amountResidualCurrency: decimal('30.12'),
  reconciled: false,
  ...overrides,
});

describe('account.move.line read adapter', () => {
  test('read serializes stored fields with Odoo names and relation pairs', async () => {
    const queries: unknown[] = [];
    const prisma = prismaWith({
      accountMoveLine: {
        findMany: async (query: unknown) => {
          queries.push(query);
          return [lineRow()];
        },
      },
    });
    expect(
      await callModel(prisma, { model: 'account.move.line', method: 'read', args: [[41]] }),
    ).toEqual([
      {
        id: 41,
        name: 'Consulting',
        display_name: 'INV/2026/001 (PO42) Consulting',
        move_id: [10, 'INV/2026/001'],
        move_name: 'INV/2026/001',
        journal_id: [4, 'Sales'],
        company_id: [1, 'Acme'],
        company_currency_id: [3, 'EUR'],
        currency_id: [2, 'USD'],
        account_id: [8, 'Receivable'],
        partner_id: [17, 'Alice'],
        date: '2026-01-02',
        invoice_date: '2026-01-01',
        date_maturity: '2026-02-01',
        ref: 'PO42',
        sequence: 2,
        parent_state: 'posted',
        display_type: 'payment_term',
        debit: 125.5,
        credit: 0,
        balance: 125.5,
        amount_currency: 150.6,
        amount_residual: 25.1,
        amount_residual_currency: 30.12,
        reconciled: false,
      },
    ]);
    expect(queries).toMatchObject([
      {
        where: { id: { in: [41n] } },
        orderBy: [{ date: 'desc' }, { moveName: 'desc' }, { id: 'asc' }],
      },
    ]);
  });

  test('fields_get exposes the read subset without loading any records', async () => {
    const fields = await callModel(prismaWith({}), {
      model: 'account.move.line',
      method: 'fields_get',
      args: [['name', 'move_id', 'debit', 'display_type', 'account_id']],
    });
    expect(fields).toMatchObject({
      name: { type: 'text', string: 'Description' },
      move_id: { type: 'many2one', relation: 'account.move', required: true, readonly: true },
      debit: { type: 'monetary', string: 'Debit' },
      display_type: { type: 'selection', required: true },
      account_id: { type: 'many2one', relation: 'account.account' },
    });
  });

  test('nullable fields use false, while nullable amounts use numeric zero', async () => {
    const prisma = prismaWith({
      accountMoveLine: {
        findMany: async () => [
          lineRow({
            name: null,
            move: { id: 10n, name: null },
            moveName: null,
            ref: null,
            journal: null,
            company: null,
            companyCurrency: null,
            account: null,
            partner: null,
            date: null,
            invoiceDate: null,
            dateMaturity: null,
            sequence: null,
            parentState: null,
            debit: null,
            credit: null,
            balance: null,
            amountCurrency: null,
            amountResidual: null,
            amountResidualCurrency: null,
            reconciled: null,
          }),
        ],
      },
    });
    expect(
      await callModel(prisma, { model: 'account.move.line', method: 'read', args: [[41]] }),
    ).toEqual([
      {
        id: 41,
        name: false,
        display_name: 'Draft Entry',
        move_id: [10, ''],
        move_name: false,
        journal_id: false,
        company_id: false,
        company_currency_id: false,
        currency_id: [2, 'USD'],
        account_id: false,
        partner_id: false,
        date: false,
        invoice_date: false,
        date_maturity: false,
        ref: false,
        sequence: 0,
        parent_state: false,
        display_type: 'payment_term',
        debit: 0,
        credit: 0,
        balance: 0,
        amount_currency: 0,
        amount_residual: 0,
        amount_residual_currency: 0,
        reconciled: false,
      },
    ]);
  });

  test('display_name omits duplicate names and the slash placeholder', async () => {
    await Promise.all(
      ['/', 'INV/2026/001', 'PO42', 'PO42 - INV/2026/001'].map(async (name) => {
        const prisma = prismaWith({
          accountMoveLine: { findMany: async () => [lineRow({ name })] },
        });
        expect(
          await callModel(prisma, {
            model: 'account.move.line',
            method: 'read',
            args: [[41], ['display_name']],
          }),
        ).toEqual([{ id: 41, display_name: 'INV/2026/001 (PO42)' }]);
      }),
    );
  });

  test('read preserves requested ID order and omits records that do not exist', async () => {
    const prisma = prismaWith({
      accountMoveLine: { findMany: async () => [lineRow({ id: 5n, name: 'Other' }), lineRow()] },
    });
    expect(
      await callModel(prisma, {
        model: 'account.move.line',
        method: 'read',
        args: [[41, 5, 999], ['name']],
      }),
    ).toEqual([
      { id: 41, name: 'Consulting' },
      { id: 5, name: 'Other' },
    ]);
  });

  test('search_read filters relations and states, applies the Odoo order, then paginates', async () => {
    const queries: unknown[] = [];
    const prisma = prismaWith({
      accountMoveLine: {
        findMany: async (query: unknown) => {
          queries.push(query);
          const date = new Date('2026-01-03T00:00:00Z');
          return [
            lineRow({ id: 31n, moveName: 'M2' }),
            lineRow({ id: 13n, date, moveName: 'M1' }),
            lineRow({ id: 12n, date, moveName: 'M2' }),
            lineRow({ id: 11n, date, moveName: 'M2' }),
            lineRow({ id: 14n, date, moveName: 'M9', company: { id: 2n, name: 'Other' } }),
            lineRow({ id: 15n, date, moveName: 'M9', parentState: 'draft' }),
          ];
        },
      },
    });
    expect(
      await callModel(prisma, {
        model: 'account.move.line',
        method: 'search_read',
        kwargs: {
          domain: [
            ['company_id', '=', 1],
            ['parent_state', '=', 'posted'],
          ],
          fields: ['move_name', 'balance'],
          offset: 1,
          limit: 2,
        },
      }),
    ).toEqual([
      { id: 12, move_name: 'M2', balance: 125.5 },
      { id: 13, move_name: 'M1', balance: 125.5 },
    ]);
    expect(queries).toMatchObject([{ where: {} }]);
  });

  test('web_read projects the relation ID and display name specification', async () => {
    const prisma = prismaWith({ accountMoveLine: { findMany: async () => [lineRow()] } });
    expect(
      await callModel(prisma, {
        model: 'account.move.line',
        method: 'web_read',
        args: [[41]],
        kwargs: { specification: { balance: {}, move_id: { fields: { display_name: {} } } } },
      }),
    ).toEqual([{ id: 41, balance: 125.5, move_id: { id: 10, display_name: 'INV/2026/001' } }]);
  });

  test('unknown fields fail even for an empty read, before loading records', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'account.move.line',
        method: 'read',
        args: [[], ['tax_ids']],
      }),
    ).rejects.toThrow('account.move.line has no field tax_ids');
  });

  test('every generic write remains rejected without touching the database', async () => {
    await Promise.all(
      ['create', 'write', 'unlink', 'web_unlink', 'name_create', 'web_save'].map(async (method) => {
        await expect(
          callModel(prismaWith({}), {
            model: 'account.move.line',
            method,
            args: [[41], { name: 'Changed' }],
          }),
        ).rejects.toThrow('account.move.line is read-only');
      }),
    );
  });
});
