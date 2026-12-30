import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  resolveLineCommandAmounts,
  storedAmountNumber,
} from './web.writes.account-move.line-amounts';

import type { WriteClient } from './web.writes';
import {
  header,
  lineRow,
  moveRow,
  sessionUser,
  writePrisma,
} from './web.account-move.spec-support';

const writeLines = (
  prisma: ReturnType<typeof writePrisma>['prisma'],
  commands: unknown[],
  ids: number[] = [10],
) =>
  callModel(
    prisma,
    { model: 'account.move', method: 'write', args: [ids, { line_ids: commands }] },
    sessionUser,
  );

describe('wave 89 accounting write regressions', () => {
  test('editing debit replaces the previous balance', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 100, balance: 100 })],
    });
    await writeLines(prisma, [[1, 11, { debit: 60 }]]);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 60, credit: 0, balance: 60 });
  });

  test('explicitly clearing balance clears debit and credit', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 100, balance: 100 })],
    });
    await writeLines(prisma, [[1, 11, { balance: 0 }]]);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 0, credit: 0, balance: 0 });
  });

  test('header date propagates to the stored related line date', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
    });
    await callModel(
      prisma,
      { model: 'account.move', method: 'write', args: [[10], { date: '2026-05-10' }] },
      sessionUser,
    );
    expect(state.accountMoveLine[0].date).toEqual(new Date('2026-05-10T00:00:00Z'));
  });

  test('a posted move with nonzero lines cannot be deleted through generic unlink', async () => {
    const { prisma } = writePrisma({
      accountMove: [moveRow({ state: 'posted' })],
      accountMoveLine: [lineRow(11n, 10n, { parentState: 'posted', debit: 100, balance: 100 })],
    });
    await expect(
      callModel(prisma, { model: 'account.move', method: 'unlink', args: [[10]] }, sessionUser),
    ).rejects.toThrow('posted_move_immutable');
  });

  test('reparenting refreshes totals of both old and new moves', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [
        moveRow({ moveType: 'entry' }),
        moveRow({ id: 20n, amountUntaxed: 10, amountTotal: 10 }),
      ],
      accountMoveLine: [lineRow(11n, 20n, { credit: 10, balance: -10, amountCurrency: -10 })],
    });
    await writeLines(prisma, [[4, 11, 0]]);
    expect(state.accountMove.find((move) => move.id === 20n)).toMatchObject({
      amountUntaxed: 0,
      amountTotal: 0,
    });
    expect(state.accountMove.find((move) => move.id === 10n)?.amountTotal).toBe(0);
  });
});

describe('account.move.line command amount intent', () => {
  test.each([
    [
      'credit replaces old debit',
      { credit: 60 },
      { debit: 100, balance: 100 },
      { debit: 0, credit: 60, balance: -60 },
    ],
    [
      'negative balance flips sign',
      { balance: -40 },
      { debit: 100, balance: 100 },
      { debit: 0, credit: 40, balance: -40 },
    ],
    [
      'explicit zero debit keeps other side',
      { debit: 0 },
      { credit: 50, balance: -50 },
      { debit: 0, credit: 50, balance: -50 },
    ],
    [
      'explicit zero credit keeps other side',
      { credit: 0 },
      { debit: 100, balance: 100 },
      { debit: 100, credit: 0, balance: 100 },
    ],
    [
      'both sides with zero credit',
      { debit: 80, credit: 0 },
      { balance: 100, debit: 100 },
      { debit: 80, credit: 0, balance: 80 },
    ],
  ] as const)('UPDATE(1): %s', async (_label, command, seed, expected) => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, seed)],
    });
    await writeLines(prisma, [[1, 11, command]]);
    expect(state.accountMoveLine[0]).toMatchObject(expected);
  });

  test.each([
    ['debit', { debit: 75 }, { debit: 75, credit: 0, balance: 75 }],
    ['credit', { credit: 25 }, { debit: 0, credit: 25, balance: -25 }],
    ['negative balance', { balance: -30 }, { debit: 0, credit: 30, balance: -30 }],
    ['zero balance', { balance: 0 }, { debit: 0, credit: 0, balance: 0 }],
  ] as const)('CREATE(0) with %s', async (_label, values, expected) => {
    const { prisma, state } = writePrisma({ accountMove: [], accountMoveLine: [] });
    await callModel(
      prisma,
      {
        model: 'account.move',
        method: 'create',
        args: [{ ...header, line_ids: [[0, 0, values]] }],
      },
      sessionUser,
    );
    expect(state.accountMoveLine[0]).toMatchObject(expected);
  });

  test('repeated UPDATE(1) commands read the current stored balance', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 100, balance: 100 })],
    });
    await writeLines(prisma, [
      [1, 11, { debit: 60 }],
      [1, 11, { balance: 0 }],
      [1, 11, { credit: 15 }],
    ]);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 0, credit: 15, balance: -15 });
  });

  test('note and section lines cannot carry nonzero amounts', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
    });
    await expect(
      writeLines(prisma, [[0, 0, { display_type: 'line_note', debit: 5, balance: 5 }]]),
    ).rejects.toThrow('note and section lines cannot carry a nonzero amount');
    expect(state.accountMoveLine).toHaveLength(1);
    await expect(
      writeLines(prisma, [[1, 11, { display_type: 'line_section', debit: 5 }]]),
    ).rejects.toThrow('note and section lines cannot carry a nonzero amount');
    expect(state.accountMoveLine[0]).toMatchObject({ displayType: 'product', debit: 0 });
  });

  test('invalid amounts and ambiguous combinations fail 400 before SQL', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 100, balance: 100 })],
    });
    const bad = [
      [1, 11, { debit: -10 }],
      [1, 11, { credit: -10 }],
      [1, 11, { debit: Number.NaN }],
      [1, 11, { balance: Number.POSITIVE_INFINITY }],
      [1, 11, { debit: null }],
      [1, 11, { balance: false }],
      [1, 11, { debit: 10, credit: 5 }],
      [1, 11, { balance: 10, debit: 5 }],
    ];
    await Promise.all(
      bad.map(async (command) => {
        await expect(writeLines(prisma, [command])).rejects.toThrow();
      }),
    );
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 100, credit: 0, balance: 100 });
  });
});

describe('stored numeric-like amounts in UPDATE(1) zero-side commands', () => {
  const decimalLike = (value: string) => ({
    toNumber: () => Number(value),
    valueOf: () => value,
    toString: () => value,
  });

  test('debit: 0 preserves a stored numeric-string credit and its negative balance', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 0, credit: '25', balance: -25 })],
    });
    await writeLines(prisma, [[1, 11, { debit: 0 }]]);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 0, credit: 25, balance: -25 });
    expect(state.accountMoveLine[0].balance).toBe(-25);
  });

  test('credit: 0 preserves a stored numeric-string debit and its positive balance', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: '40', credit: 0, balance: 40 })],
    });
    await writeLines(prisma, [[1, 11, { credit: 0 }]]);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 40, credit: 0, balance: 40 });
  });

  test('stored Decimal-like values normalize like numbers', async () => {
    // Prisma's runtime.Decimal (@prisma/client-runtime-utils) is an object with
    // toNumber/valueOf; Number(decimal) yields its numeric value.
    const tx = {
      accountMoveLine: {
        findMany: async () => [
          {
            id: 11n,
            debit: decimalLike('0'),
            credit: decimalLike('25'),
            balance: -25,
            displayType: 'product',
          },
        ],
      },
    };
    const resolved = await resolveLineCommandAmounts(
      tx as unknown as WriteClient,
      { type: 'update', id: 11, values: { debit: 0 } },
      { debit: 0 },
      'account.move.line_ids',
    );
    expect(resolved).toMatchObject({ debit: 0, credit: 25, balance: -25 });
  });

  test('negative numeric-string stored sides normalize and zero stored sides stay zero', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [
        lineRow(11n, 10n, { debit: '-12', credit: 0, balance: -12 }),
        lineRow(12n, 10n, { debit: 0, credit: '0', balance: -0 }),
      ],
    });
    await writeLines(prisma, [
      [1, 11, { debit: 0 }],
      [1, 12, { credit: 0 }],
    ]);
    expect(state.accountMoveLine.find((line) => line.id === 11n)).toMatchObject({
      debit: 0,
      credit: 12,
      balance: -12,
    });
    const zeroLine = state.accountMoveLine.find((line) => line.id === 12n);
    expect(zeroLine?.debit).toBe(0);
    expect(zeroLine?.credit).toBe(0);
    expect(zeroLine?.balance).toBe(0);
  });

  test('malformed stored values fail closed and string wire inputs remain rejected', async () => {
    expect(() => storedAmountNumber('not-a-number', 'account.move.line_ids')).toThrow(
      'stored amount',
    );
    expect(() => storedAmountNumber({}, 'account.move.line_ids')).toThrow('stored amount');
    expect(storedAmountNumber(null, 'account.move.line_ids')).toBe(0);
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n, { debit: 0, credit: '25', balance: -25 })],
    });
    await expect(writeLines(prisma, [[1, 11, { debit: '25' }]])).rejects.toThrow();
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 0, credit: '25', balance: -25 });
  });
});
