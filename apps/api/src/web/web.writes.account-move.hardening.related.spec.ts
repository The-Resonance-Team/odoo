import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  company,
  journal,
  lineRow,
  moveRow,
  sessionUser,
  writePrisma,
} from './web.account-move.spec-support';

const otherJournal = {
  id: 8n,
  code: 'OTH',
  name: { en_US: 'Other' },
  companyId: 9n,
  currencyId: 3n,
  company: { currencyId: 3n },
};
const otherCompany = { id: 9n, name: 'Other Company', currencyId: 3n };

describe('account.move stored related field refresh', () => {
  test('header date, invoice date, ref, name and journal refresh stored line fields', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n), lineRow(12n, 10n)],
      accountJournal: [journal, otherJournal],
      company: [company, otherCompany],
    });
    await callModel(
      prisma,
      {
        model: 'account.move',
        method: 'write',
        args: [
          [10],
          {
            journal_id: 8,
            date: '2026-06-01',
            invoice_date: '2026-06-02',
            ref: 'NEW-REF',
            name: 'INV/NEW',
          },
        ],
      },
      sessionUser,
    );
    expect(state.accountMove[0]).toMatchObject({
      journalId: 8n,
      companyId: 9n,
      currencyId: 3n,
      date: new Date('2026-06-01T00:00:00Z'),
      invoiceDate: new Date('2026-06-02T00:00:00Z'),
      ref: 'NEW-REF',
      name: 'INV/NEW',
    });
    for (const line of state.accountMoveLine) {
      expect(line).toMatchObject({
        journalId: 8n,
        companyId: 9n,
        companyCurrencyId: 3n,
        currencyId: 3n,
        date: new Date('2026-06-01T00:00:00Z'),
        invoiceDate: new Date('2026-06-02T00:00:00Z'),
        ref: 'NEW-REF',
        moveName: 'INV/NEW',
        parentState: 'draft',
      });
    }
  });

  test('explicit company or currency disagreeing with the journal fails 400 and rolls back', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
      accountJournal: [journal, otherJournal],
      company: [company, otherCompany],
    });
    await Promise.all(
      [
        { journal_id: 8, company_id: 1, date: '2026-06-01' },
        { journal_id: 8, currency_id: 2, date: '2026-06-01' },
      ].map(async (values) => {
        await expect(
          callModel(
            prisma,
            { model: 'account.move', method: 'write', args: [[10], values] },
            sessionUser,
          ),
        ).rejects.toThrow('disagrees with journal 8');
      }),
    );
    expect(state.accountMove[0]).toMatchObject({ journalId: 7n, companyId: 1n, currencyId: 2n });
    expect(state.accountMoveLine[0]).toMatchObject({
      journalId: 7n,
      date: new Date('2026-04-01T00:00:00Z'),
    });
  });

  test('header and line command overriding the same related field fails 400 and rolls back', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n)],
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'account.move',
          method: 'write',
          args: [[10], { date: '2026-05-10', line_ids: [[1, 11, { date: '2026-06-01' }]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('header date conflicts with a line_ids command setting date');
    expect(state.accountMove[0].date).toEqual(new Date('2026-04-01T00:00:00Z'));
    expect(state.accountMoveLine[0].date).toEqual(new Date('2026-04-01T00:00:00Z'));
  });

  test('command date and ref overrides win when the header does not set them', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow()],
      accountMoveLine: [lineRow(11n, 10n), lineRow(12n, 10n)],
    });
    await callModel(
      prisma,
      {
        model: 'account.move',
        method: 'write',
        args: [[10], { line_ids: [[1, 11, { date: '2026-06-01', ref: 'LINE' }]] }],
      },
      sessionUser,
    );
    expect(state.accountMoveLine.find((line) => line.id === 11n)).toMatchObject({
      date: new Date('2026-06-01T00:00:00Z'),
      ref: 'LINE',
    });
    expect(state.accountMoveLine.find((line) => line.id === 12n)).toMatchObject({
      date: new Date('2026-04-01T00:00:00Z'),
      ref: 'SO001',
    });
  });

  test('reparenting refreshes related fields from the new parent and both totals', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [
        moveRow({ moveType: 'entry', amountTotal: 10 }),
        moveRow({
          id: 20n,
          moveType: 'entry',
          date: new Date('2026-07-01T00:00:00Z'),
          invoiceDate: new Date('2026-07-02T00:00:00Z'),
          ref: 'DEST',
          name: 'INV/DEST',
          journalId: 8n,
          companyId: 9n,
          currencyId: 3n,
          amountTotal: 5,
        }),
      ],
      accountMoveLine: [
        lineRow(11n, 20n, {
          debit: 10,
          balance: 10,
          amountCurrency: 10,
          date: new Date('2026-07-01T00:00:00Z'),
          journalId: 8n,
          companyId: 9n,
          companyCurrencyId: 3n,
          currencyId: 3n,
          invoiceDate: new Date('2026-07-02T00:00:00Z'),
          ref: 'DEST',
          moveName: 'INV/DEST',
        }),
      ],
      accountJournal: [journal, otherJournal],
      company: [company, otherCompany],
    });
    await callModel(
      prisma,
      { model: 'account.move', method: 'write', args: [[10], { line_ids: [[4, 11, 0]] }] },
      sessionUser,
    );
    expect(state.accountMoveLine[0]).toMatchObject({
      moveId: 10n,
      date: new Date('2026-04-01T00:00:00Z'),
      journalId: 7n,
      companyId: 1n,
      companyCurrencyId: 2n,
      currencyId: 2n,
      invoiceDate: new Date('2026-04-01T00:00:00Z'),
      ref: 'SO001',
      moveName: 'INV/2026/0001',
    });
    expect(state.accountMove.find((move) => move.id === 20n)?.amountTotal).toBe(0);
    expect(state.accountMove.find((move) => move.id === 10n)?.amountTotal).toBe(10);
  });

  test('reparenting to a move without currency fails 400 and rolls back', async () => {
    const { prisma, state } = writePrisma({
      accountMove: [moveRow({ moveType: 'entry' }), moveRow({ id: 20n, currencyId: null })],
      accountMoveLine: [lineRow(11n, 10n, { debit: 5, balance: 5, amountCurrency: 5 })],
    });
    await expect(
      callModel(
        prisma,
        { model: 'account.move', method: 'write', args: [[20], { line_ids: [[4, 11, 0]] }] },
        sessionUser,
      ),
    ).rejects.toThrow('has no currency_id');
    expect(state.accountMoveLine[0].moveId).toBe(10n);
  });
});
