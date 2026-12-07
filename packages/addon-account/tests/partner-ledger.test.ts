import { describe, expect, test } from 'bun:test';

import { computePartnerLedger } from '../index';
import type { PartnerLedgerLine } from '../index';

function line(id: number, overrides: Partial<PartnerLedgerLine> = {}): PartnerLedgerLine {
  return {
    id,
    partnerId: 1,
    accountId: 10,
    date: '2024-01-01',
    moveName: 'MISC/2024/0001',
    debit: 0,
    credit: 0,
    balance: 0,
    ...overrides,
  };
}

describe('computePartnerLedger', () => {
  test('an empty ledger has no lines and zero totals', () => {
    expect(computePartnerLedger({ lines: [] })).toEqual({
      openingBalance: 0,
      debit: 0,
      credit: 0,
      balance: 0,
      closingBalance: 0,
      lineCount: 0,
      lines: [],
      byPartner: [],
      byAccount: [],
    });
  });

  test('one partner with several lines across dates is ordered and balanced', () => {
    const result = computePartnerLedger({
      lines: [
        line(3, { date: '2024-03-01', moveName: 'INV/3', debit: 50, balance: 50, currencyId: 7 }),
        line(1, { date: '2024-01-15', moveName: 'INV/1', debit: 100, balance: 100 }),
        line(2, { date: '2024-01-15', moveName: 'INV/1', credit: 30, balance: -30 }),
      ],
    });

    expect(result.lines.map((entry) => entry.id)).toEqual([1, 2, 3]);
    expect(result.lines.map((entry) => entry.runningBalance)).toEqual([100, 70, 120]);
    expect(result.lines[2]?.currencyId).toBe(7);
    expect(result.debit).toBe(150);
    expect(result.credit).toBe(30);
    expect(result.balance).toBe(120);
    expect(result.lines.at(-1)?.runningBalance).toBe(result.closingBalance);
    expect(result.byPartner).toEqual([
      {
        partnerId: 1,
        openingBalance: 0,
        debit: 150,
        credit: 30,
        balance: 120,
        closingBalance: 120,
        lineCount: 3,
      },
    ]);
  });

  test('ties on date break by move name and then numerically by line id', () => {
    const result = computePartnerLedger({
      lines: [
        line(10, { moveName: 'B/1', balance: 1 }),
        line(2, { moveName: 'A/1', balance: 2 }),
        line(1, { moveName: 'A/1', balance: 3 }),
      ],
    });

    expect(result.lines.map((entry) => entry.id)).toEqual([1, 2, 10]);
    expect(result.lines.map((entry) => entry.runningBalance)).toEqual([3, 5, 6]);
  });

  test('a date range starts the running balance at the opening balance', () => {
    const result = computePartnerLedger({
      lines: [
        line(1, { date: '2023-12-31', moveName: 'OLD/1', debit: 200, balance: 200 }),
        line(2, { date: '2024-01-01', moveName: 'INV/1', debit: 10, balance: 10 }),
        line(3, { date: '2024-01-31', moveName: 'INV/2', credit: 4, balance: -4 }),
        line(4, { date: '2024-02-01', moveName: 'INV/3', debit: 5, balance: 5 }),
      ],
      dateFrom: '2024-01-01',
      dateTo: '2024-01-31',
    });

    expect(result.openingBalance).toBe(200);
    expect(result.lines.map((entry) => entry.id)).toEqual([2, 3]);
    expect(result.lines.map((entry) => entry.runningBalance)).toEqual([210, 206]);
    expect(result.balance).toBe(6);
    expect(result.closingBalance).toBe(206);
    expect(result.lines.at(-1)?.runningBalance).toBe(result.closingBalance);
    expect(result.byPartner).toEqual([
      {
        partnerId: 1,
        openingBalance: 200,
        debit: 10,
        credit: 4,
        balance: 6,
        closingBalance: 206,
        lineCount: 2,
      },
    ]);
  });

  test('a partner with only opening lines keeps its closing balance', () => {
    const result = computePartnerLedger({
      lines: [line(1, { partnerId: 5, date: '2023-06-01', balance: 70 })],
      dateFrom: '2024-01-01',
    });

    expect(result.lines).toEqual([]);
    expect(result.openingBalance).toBe(70);
    expect(result.closingBalance).toBe(70);
    expect(result.byPartner).toEqual([
      {
        partnerId: 5,
        openingBalance: 70,
        debit: 0,
        credit: 0,
        balance: 0,
        closingBalance: 70,
        lineCount: 0,
      },
    ]);
  });

  test('several partners and accounts are grouped and sorted by id', () => {
    const result = computePartnerLedger({
      lines: [
        line(1, { partnerId: 2, accountId: 20, date: '2024-01-02', debit: 40, balance: 40 }),
        line(2, { partnerId: 1, accountId: 10, date: '2024-01-01', debit: 100, balance: 100 }),
        line(3, { partnerId: 1, accountId: 20, date: '2024-01-03', credit: 25, balance: -25 }),
        line(4, { partnerId: null, accountId: 30, date: '2024-01-04', credit: 5, balance: -5 }),
      ],
    });

    expect(result.byPartner.map((total) => total.partnerId)).toEqual([null, 1, 2]);
    expect(result.byPartner.map((total) => total.balance)).toEqual([-5, 75, 40]);
    expect(result.byAccount.map((total) => total.accountId)).toEqual([10, 20, 30]);
    expect(result.byAccount.map((total) => total.balance)).toEqual([100, 15, -5]);
    expect(result.lines.map((entry) => entry.runningBalance)).toEqual([100, 140, 115, 110]);
  });

  test('an inverted date range is rejected', () => {
    expect(() =>
      computePartnerLedger({ lines: [], dateFrom: '2024-02-01', dateTo: '2024-01-01' }),
    ).toThrow('invalid partner ledger range');
  });
});
