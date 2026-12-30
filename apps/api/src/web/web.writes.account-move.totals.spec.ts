import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { syncAccountMoveAmounts } from './web.writes.account-move.totals';

import type { WriteClient } from './web.writes';
import { lineRow, moveRow, sessionUser, writePrisma } from './web.account-move.spec-support';

describe('account.move stored totals recomputation', () => {
  test('draft invoice totals follow display types and direction sign', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ moveType: 'out_invoice' })],
      accountMoveLine: [
        lineRow(11n, 10n, {
          displayType: 'product',
          debit: 100,
          balance: 100,
          amountCurrency: 100,
        }),
        lineRow(12n, 10n, {
          displayType: 'tax',
          debit: 10,
          balance: 10,
          amountCurrency: 10,
        }),
        lineRow(13n, 10n, {
          displayType: 'payment_term',
          debit: 110,
          balance: 110,
          amountCurrency: 110,
          amountResidualCurrency: 40,
        }),
        lineRow(14n, 10n, {
          displayType: 'line_section',
          balance: 99,
          debit: 99,
          amountCurrency: 99,
        }),
      ],
    });
    expect(
      await callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], { ref: 'INV-EDIT' }] },
        sessionUser,
      ),
    ).toBe(true);
    // out_invoice has direction_sign -1; draft residual keeps its stored value.
    expect(state.accountMove[0]).toMatchObject({
      amountUntaxed: -100,
      amountTax: -10,
      amountTotal: -110,
      amountResidual: 0,
    });
    expect(state.accountMoveLine.find((line) => line.id === 14n)).toMatchObject({
      balance: 0,
      debit: 0,
      credit: 0,
      amountCurrency: 99,
    });
  });

  test('pure posted totals use payment_term residual without a generic posted write', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ moveType: 'out_invoice', state: 'posted' })],
      accountMoveLine: [
        lineRow(11n, 10n, {
          displayType: 'product',
          debit: 100,
          balance: 100,
          amountCurrency: 100,
        }),
        lineRow(12n, 10n, {
          displayType: 'payment_term',
          debit: 110,
          balance: 110,
          amountCurrency: 110,
          amountResidualCurrency: 40,
        }),
        lineRow(13n, 10n, {
          displayType: 'line_section',
          balance: 99,
          debit: 99,
          amountCurrency: 99,
        }),
      ],
    });
    await prisma.client.$transaction((tx) =>
      syncAccountMoveAmounts(tx as unknown as WriteClient, [10n]),
    );
    expect(state.accountMove[0]).toMatchObject({
      amountUntaxed: -100,
      amountTax: 0,
      amountTotal: -100,
      amountResidual: 40,
    });
    expect(state.accountMoveLine.find((line) => line.id === 13n)).toMatchObject({
      balance: 0,
      debit: 0,
      credit: 0,
    });
  });

  test('draft invoice keeps its stored residual because tax_totals are not served', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ moveType: 'in_invoice', amountResidual: 123 })],
      accountMoveLine: [
        lineRow(11n, 10n, {
          displayType: 'product',
          balance: -100,
          credit: 100,
          amountCurrency: -100,
        }),
        lineRow(12n, 10n, {
          displayType: 'payment_term',
          balance: 100,
          debit: 100,
          amountCurrency: 100,
          amountResidualCurrency: 70,
        }),
      ],
    });
    await callModel(
      prisma,
      { model: 'account.move', method: 'write', args: [[10], { ref: 'BILL' }] },
      sessionUser,
    );
    // in_invoice has direction_sign +1.
    expect(state.accountMove[0]).toMatchObject({
      amountUntaxed: -100,
      amountTax: 0,
      amountTotal: -100,
      amountResidual: 123,
    });
  });
});

describe('account.move generic methods on the write surface', () => {
  test('default_get, name_create, archive/toggle_active and copy follow documented limits', async () => {
    const { prisma, state } = writePrisma({ accountMove: [moveRow({ name: 'INV/2026/0001' })] });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'default_get',
        args: [['state', 'date', 'line_ids', 'journal_id', 'currency_id', 'amount_total']],
      }),
    ).toEqual({
      state: 'draft',
      date: false,
      line_ids: [],
      journal_id: false,
      currency_id: false,
      amount_total: 0,
    });
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'name_create', args: ['TEST'] },
        sessionUser,
      ),
    ).rejects.toThrow('account.move.date is required');
    await Promise.all(
      ['action_archive', 'action_unarchive', 'toggle_active'].map(async (method) => {
        await expect(
          callModel(prisma, { model: 'account.move', method, args: [[10]] }, sessionUser),
        ).rejects.toThrow('account.move has no field active');
      }),
    );
    expect(
      await callModel(prisma, { model: 'account.move', method: 'copy', args: [[10]] }, sessionUser),
    ).toBe(100);
    expect(state.accountMove).toHaveLength(2);
    expect(state.accountMove[1]).toMatchObject({
      id: 100n,
      name: 'INV/2026/0001',
      state: 'draft',
      moveType: 'out_invoice',
    });
    expect(state.accountMoveLine).toHaveLength(0);
  });
});
