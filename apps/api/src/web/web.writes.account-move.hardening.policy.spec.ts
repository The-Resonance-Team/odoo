import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineRow, moveRow, sessionUser, writePrisma } from './web.account-move.spec-support';

const postedStates = ['posted', 'cancel'] as const;

describe('ADR 0016 generic account.move write and unlink guards', () => {
  test.each(postedStates)(
    '%s move rejects scalar, line_ids, web_save and unlink',
    async (state) => {
      const { prisma, state: db } = writePrisma({
        accountMove: [moveRow({ state })],
        accountMoveLine: [lineRow(11n, 10n, { parentState: state, debit: 100, balance: 100 })],
      });
      const calls = [
        { model: 'account.move', method: 'write', args: [[10], { ref: 'HACK' }] },
        {
          model: 'account.move',
          method: 'write',
          args: [[10], { line_ids: [[1, 11, { debit: 5 }]] }],
        },
        { model: 'account.move', method: 'web_save', args: [[10], { ref: 'HACK' }, { ref: {} }] },
        { model: 'account.move', method: 'unlink', args: [[10]] },
        { model: 'account.move', method: 'web_unlink', args: [[10]] },
      ];
      await Promise.all(
        calls.map(async (call) => {
          await expect(callModel(prisma, call, sessionUser)).rejects.toThrow(
            state === 'posted' ? 'posted_move_immutable' : 'cancelled_move_immutable',
          );
        }),
      );
      expect(db.accountMove).toHaveLength(1);
      expect(db.accountMoveLine[0]).toMatchObject({ debit: 100, balance: 100, ref: 'SO001' });
    },
  );

  test('an empty write on a posted move remains a no-op', async () => {
    const { prisma, state: db } = writePrisma({
      accountMove: [moveRow({ state: 'posted' })],
      accountMoveLine: [lineRow(11n, 10n, { parentState: 'posted' })],
    });
    expect(
      await callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], {}] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.accountMove[0].ref).toBe('SO001');
  });

  test('draft moves remain editable and deletable with line cascade', async () => {
    const { prisma, state: db } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
    });
    expect(
      await callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], { ref: 'EDIT' }] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'account.move', method: 'unlink', args: [[10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.accountMove).toHaveLength(0);
    expect(db.accountMoveLine).toHaveLength(0);
  });

  test('missing written moves fail closed', async () => {
    const { prisma } = writePrisma();
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[999], { ref: 'X' }] },
        sessionUser,
      ),
    ).rejects.toThrow('account.move record 999 not found');
    await expect(
      callModel(prisma, { model: 'account.move', method: 'unlink', args: [[999]] }, sessionUser),
    ).rejects.toThrow('account.move record 999 not found');
  });
});

describe('line_ids commands respect OLD parent immutability', () => {
  const commands = [
    ['UPDATE(1)', [1, 11, { debit: 5 }]],
    ['DELETE(2)', [2, 11, 0]],
    ['UNLINK(3)', [3, 11, 0]],
    ['LINK(4)', [4, 11, 0]],
    ['SET(6)', [6, 0, [11]]],
  ] as const;

  const cases = postedStates.flatMap((oldState) =>
    commands.map(([label, command]) => [oldState, label, command] as const),
  );

  test.each(cases)('%s old parent blocks %s', async (oldState, _label, command) => {
    const { prisma, state: db } = writePrisma({
      accountMove: [moveRow({ id: 20n, state: 'draft' }), moveRow({ id: 10n, state: oldState })],
      accountMoveLine: [lineRow(11n, 10n, { parentState: oldState, debit: 100, balance: 100 })],
    });
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[20], { line_ids: [command] }] },
        sessionUser,
      ),
    ).rejects.toThrow(oldState === 'posted' ? 'posted_move_immutable' : 'cancelled_move_immutable');
    expect(db.accountMoveLine[0]).toMatchObject({
      id: 11n,
      moveId: 10n,
      debit: 100,
      balance: 100,
    });
  });

  test('SET(6) on create cannot adopt a line of a posted move', async () => {
    const { prisma, state: db } = writePrisma({
      accountMove: [moveRow({ id: 10n, state: 'posted' })],
      accountMoveLine: [lineRow(11n, 10n, { parentState: 'posted' })],
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'account.move',
          method: 'create',
          args: [
            { journal_id: 7, date: '2026-04-01', move_type: 'entry', line_ids: [[6, 0, [11]]] },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('posted_move_immutable');
    expect(db.accountMoveLine[0].moveId).toBe(10n);
  });

  test('a line with a missing parent move fails closed', async () => {
    const { prisma, state: db } = writePrisma({
      accountMove: [moveRow({ moveType: 'entry' })],
      accountMoveLine: [lineRow(11n, 999n)],
    });
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], { line_ids: [[4, 11, 0]] }] },
        sessionUser,
      ),
    ).rejects.toThrow('parent account.move 999 is not present');
    expect(db.accountMoveLine[0].moveId).toBe(999n);
  });
});
