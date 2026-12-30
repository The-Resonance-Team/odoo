import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  header,
  lineRow,
  moveRow,
  sessionUser,
  writePrisma,
} from './web.account-move.spec-support';

describe('account.move line_ids projection and account.move.line command fields', () => {
  test('fields_get and read expose line_ids as an id list', async () => {
    const { prisma } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(21n, 10n), lineRow(22n, 10n)],
    });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'fields_get',
        args: [['line_ids'], ['type', 'string', 'relation']],
      }),
    ).toEqual({
      line_ids: { type: 'one2many', string: 'Journal Items', relation: 'account.move.line' },
    });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'read',
        args: [[10], ['name', 'line_ids']],
      }),
    ).toEqual([{ id: 10, name: 'INV/2026/0001', line_ids: [21, 22] }]);
  });

  test('account.move.line fields_get exposes the command-writable subset', async () => {
    const fields = await callModel(writePrisma().prisma, {
      model: 'account.move.line',
      method: 'fields_get',
      args: [
        [
          'account_id',
          'debit',
          'credit',
          'balance',
          'amount_currency',
          'date',
          'name',
          'partner_id',
        ],
        ['type', 'readonly'],
      ],
    });
    expect(fields).toEqual({
      account_id: { type: 'many2one' },
      debit: { type: 'monetary' },
      credit: { type: 'monetary' },
      balance: { type: 'monetary' },
      amount_currency: { type: 'monetary' },
      date: { type: 'date' },
      name: { type: 'text' },
      partner_id: { type: 'many2one' },
    });
  });
});

describe('account.move line_ids commands 0-6', () => {
  test('create derives journal defaults, applies line commands 0-4 and recomputes entry totals', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ id: 10n })],
      accountMoveLine: [
        lineRow(11n, 10n, { balance: 40, debit: 40, amountCurrency: 40 }),
        lineRow(12n, null, { balance: 7, debit: 7, amountCurrency: 7 }),
        lineRow(13n, 10n, { balance: 3, debit: 3, amountCurrency: 3 }),
        lineRow(14n, null, { balance: -5, credit: 5, amountCurrency: -5 }),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'account.move',
          method: 'create',
          args: [
            {
              ...header,
              ref: 'JV-001',
              line_ids: [
                [0, 0, { name: 'Rent', account_id: 8, balance: 100, amount_currency: 100 }],
                [1, 11, { name: 'Updated', credit: 40, balance: -40, amount_currency: -40 }],
                [2, 12, 0],
                [3, 13, 0],
                [4, 14, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.accountMove.find((move) => move.id === 100n)).toMatchObject({
      id: 100n,
      state: 'draft',
      autoPost: 'no',
      reviewState: 'no_review',
      moveType: 'entry',
      date: new Date('2026-04-01T00:00:00Z'),
      journalId: 7n,
      companyId: 1n,
      currencyId: 2n,
      ref: 'JV-001',
      amountUntaxed: 0,
      amountTax: 0,
      // Non-invoice moves sum amount_currency of debit lines only (account_move.py:1248-1251).
      amountTotal: 100,
      amountResidual: 0,
    });
    // UNLINK(3) deletes line 13 because AccountMoveLine.moveId is onDelete: Cascade.
    expect(state.accountMoveLine.map((line) => [line.id, line.moveId])).toEqual([
      [11n, 10n],
      [14n, 100n],
      [101n, 100n],
    ]);
    expect(state.accountMoveLine.find((line) => line.id === 101n)).toMatchObject({
      name: 'Rent',
      date: new Date('2026-04-01T00:00:00Z'),
      journalId: 7n,
      companyId: 1n,
      companyCurrencyId: 2n,
      currencyId: 2n,
      ref: 'JV-001',
      parentState: 'draft',
      displayType: 'product',
      sequence: 100,
      debit: 100,
      credit: 0,
      balance: 100,
      amountCurrency: 100,
    });
    expect(state.accountMoveLine.find((line) => line.id === 11n)).toMatchObject({
      name: 'Updated',
      debit: 0,
      credit: 40,
      balance: -40,
    });
  });

  test('write applies CLEAR(5) and SET(6) with cascade deletion and recomputes totals', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ moveType: 'entry' })],
      accountMoveLine: [
        lineRow(11n, 10n, { debit: 20, balance: 20, amountCurrency: 20 }),
        lineRow(12n, 10n, { debit: 30, balance: 30, amountCurrency: 30 }),
        lineRow(21n, null, { debit: 9, balance: 9, amountCurrency: 9 }),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'account.move',
          method: 'write',
          args: [
            [10],
            {
              ref: 'JV-002',
              line_ids: [
                [5, 0, 0],
                [6, 0, [21]],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.accountMove[0]).toMatchObject({ ref: 'JV-002', amountTotal: 9 });
    expect(state.accountMoveLine.map((line) => [line.id, line.moveId])).toEqual([[21n, 10n]]);
  });

  test('web_save creates and writes header plus line_ids in one transaction', async () => {
    const { prisma, state } = writePrisma({ accountMove: [], accountMoveLine: [] });
    expect(
      await callModel(
        prisma,
        {
          model: 'account.move',
          method: 'web_save',
          args: [
            [],
            {
              ...header,
              line_ids: [
                [0, 0, { display_type: 'product', debit: 50, balance: 50, amount_currency: 50 }],
              ],
            },
            { ref: {}, line_ids: {}, amount_total: {} },
          ],
        },
        sessionUser,
      ),
    ).toEqual([{ id: 100, ref: false, line_ids: [101], amount_total: 50 }]);
    expect(
      await callModel(
        prisma,
        {
          model: 'account.move',
          method: 'web_save',
          args: [
            [100],
            { ref: 'EDITED', line_ids: [[1, 101, { balance: 75, amount_currency: 75 }]] },
            { ref: {}, line_ids: {}, amount_total: {} },
          ],
        },
        sessionUser,
      ),
    ).toEqual([{ id: 100, ref: 'EDITED', line_ids: [101], amount_total: 75 }]);
    expect(state.accountMoveLine[0]).toMatchObject({
      debit: 75,
      credit: 0,
      balance: 75,
      amountCurrency: 75,
    });
  });

  test('a failure inside the command transaction rolls back the move and its lines', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [],
      accountMoveLine: [],
      onLineUpdate: () => {
        throw new Error('injected failure after line create');
      },
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'account.move',
          method: 'create',
          args: [
            {
              ...header,
              line_ids: [[0, 0, { display_type: 'product', balance: 10, amount_currency: 10 }]],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('injected failure after line create');
    expect(state.accountMove).toHaveLength(0);
    expect(state.accountMoveLine).toHaveLength(0);
  });
});
