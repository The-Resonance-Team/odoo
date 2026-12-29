import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  header,
  lineRow,
  moveRow,
  sessionUser,
  writePrisma,
} from './web.account-move.spec-support';

describe('account.move header validation', () => {
  test('create requires journal_id, date and move_type; currency_id comes from the journal', async () => {
    const { prisma, state } = writePrisma();
    await Promise.all(
      (
        [
          ['journal_id', { currency_id: 2, date: '2026-04-01', move_type: 'entry' }],
          ['date', { journal_id: 7, currency_id: 2, move_type: 'entry' }],
          ['move_type', { journal_id: 7, currency_id: 2, date: '2026-04-01' }],
        ] as const
      ).map(async ([field, values]) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'create', args: [values] },
            sessionUser,
          ),
        ).rejects.toThrow(`account.move.${field} is required`);
      }),
    );
    expect(state.accountMove).toHaveLength(0);
  });

  test('unknown, computed and readonly fields reject before any SQL', async () => {
    const { prisma, state } = writePrisma({ accountMove: [moveRow()] });
    const cases = [
      ['tax_totals', {}],
      ['display_name', 'HACK'],
      ['state', 'posted'],
      ['amount_total', 999],
      ['payment_state', 'paid'],
      ['journal_id', false],
      ['currency_id', null],
      ['date', false],
      ['move_type', false],
    ] as const;
    await Promise.all(
      cases.map(async ([field, value]) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'write', args: [[10], { [field]: value }] },
            sessionUser,
          ),
        ).rejects.toThrow();
      }),
    );
    expect(state.accountMove[0]).toMatchObject({ state: 'draft', amountTotal: 0, journalId: 7n });
  });

  test('bad scalar, date and many2one values return 400', async () => {
    const { prisma, state } = writePrisma({ accountMove: [moveRow()] });
    const cases = [
      { ...header, date: '2026-02-30', currency_id: 2 },
      { date: '2026-04-01', move_type: 'unknown', journal_id: 7, currency_id: 2 },
      { ...header, currency_id: 2, ref: 42 },
      { ...header, currency_id: 'USD' },
      { ...header, currency_id: 2, partner_id: 'Alice' },
      { ...header, currency_id: 2, amount_total: '100' },
    ];
    await Promise.all(
      cases.map(async (values) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'create', args: [values] },
            sessionUser,
          ),
        ).rejects.toThrow();
      }),
    );
    expect(state.accountMove).toHaveLength(1);
  });

  test('default_get is tolerant of missing journal references but create is not', async () => {
    const { prisma, state } = writePrisma({ accountJournal: [] });
    expect(
      await callModel(prisma, {
        model: 'account.move',
        method: 'default_get',
        args: [['journal_id', 'company_id', 'currency_id']],
      }),
    ).toEqual({ journal_id: false, company_id: false, currency_id: false });
    await expect(
      callModel(prisma, { model: 'account.move', method: 'create', args: [header] }, sessionUser),
    ).rejects.toThrow('account.move.journal_id: journal 7 is not present in this database');
    expect(state.accountMove).toHaveLength(0);
  });

  test('no currency can be derived from a journal without journal or company currency', async () => {
    const { prisma } = writePrisma({
      accountJournal: [{ id: 7n, companyId: 1n, currencyId: null, company: { currencyId: null } }],
    });
    await expect(
      callModel(prisma, { model: 'account.move', method: 'create', args: [header] }, sessionUser),
    ).rejects.toThrow('account.move.currency_id: journal 7 has no journal or company currency');
  });

  test('write access requires an authenticated non-public session', async () => {
    const { prisma } = writePrisma({
      accountMove: [moveRow()],
      externalIdentifier: [{ module: 'base', name: 'group_public', recordId: 99n }],
      userRoles: [99n],
    });
    await expect(
      callModel(prisma, { model: 'account.move', method: 'write', args: [[10], { ref: 'X' }] }),
    ).rejects.toThrow('authenticated session');
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], { ref: 'X' }] },
        sessionUser,
      ),
    ).rejects.toThrow('public user cannot write');
  });
});

describe('account.move.line command validation', () => {
  test('CREATE(0) and UPDATE(1) validate line fields against the schema', async () => {
    const { prisma, state } = writePrisma({ accountMove: [moveRow()] });
    const commands = [
      [0, 0, { display_type: 'product', tax_ids: [1] }],
      [0, 0, { display_type: 'product', amount_currency: '10' }],
      [0, 0, { display_type: 'product', date: '2026-02-30' }],
      [0, 0, { display_type: 'unknown' }],
      [0, 0, { display_type: 'product', currency_id: false }],
      [0, 0, { display_type: false }],
      [0, 0, { display_type: 'product', account_id: 'Receivable' }],
      [0, 0, { display_type: 'product', debit: 10, credit: 5 }],
      [0, 0, { display_type: 'product', balance: 10, debit: 5 }],
      [0, 0, { display_type: 'product', line_ids: [[5, 0, 0]] }],
    ];
    await Promise.all(
      commands.map(async (command) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'write', args: [[10], { line_ids: [command] }] },
            sessionUser,
          ),
        ).rejects.toThrow();
      }),
    );
    expect(state.accountMoveLine).toHaveLength(0);
  });

  test('commands referencing unknown related line ids fail before SQL', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
    });
    const commands = [
      [1, 999, { balance: 1 }],
      [2, 999, 0],
      [3, 999, 0],
      [4, 999, 0],
      [6, 0, [11, 999]],
    ];
    await Promise.all(
      commands.map(async (command) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'write', args: [[10], { line_ids: [command] }] },
            sessionUser,
          ),
        ).rejects.toThrow('references unknown related record id(s) 999');
      }),
    );
    expect(state.accountMoveLine).toHaveLength(1);
  });

  test('empty command list is a no-op and does not change stored amounts', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ amountTotal: 42 })],
      accountMoveLine: [lineRow(11n, 10n, { debit: 42, balance: 42, amountCurrency: 42 })],
    });
    expect(
      await callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[10], { line_ids: [] }] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.accountMove[0]?.amountTotal).toBe(42);
  });
});
