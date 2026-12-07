import { describe, expect, test } from 'bun:test';

import {
  type AccountReportMoveLine,
  type AccountReportPeriod,
  type AccountReportPeriodResult,
  type AccountType,
  computeAccountReport,
} from '../index';

const PERIOD: AccountReportPeriod = { dateFrom: '2026-01-01', dateTo: '2026-12-31' };

// The account_type selection, in declaration order (account_account.py:66-90).
const ALL_ACCOUNT_TYPES: readonly AccountType[] = [
  'asset_receivable',
  'asset_cash',
  'asset_current',
  'asset_non_current',
  'asset_prepayments',
  'asset_fixed',
  'liability_payable',
  'liability_credit_card',
  'liability_current',
  'liability_non_current',
  'equity',
  'equity_unaffected',
  'equity_retained',
  'income',
  'income_other',
  'expense',
  'expense_other',
  'expense_depreciation',
  'expense_direct_cost',
  'off_balance',
];

const BALANCE_SHEET_TYPES: readonly AccountType[] = [
  'asset_receivable',
  'asset_cash',
  'asset_current',
  'asset_non_current',
  'asset_prepayments',
  'asset_fixed',
  'liability_payable',
  'liability_credit_card',
  'liability_current',
  'liability_non_current',
  'equity',
  'equity_unaffected',
  'equity_retained',
];

function moveLine(
  accountType: AccountType,
  values: Partial<Omit<AccountReportMoveLine, 'accountType'>> = {},
): AccountReportMoveLine {
  return { accountId: 1, date: '2026-06-15', debit: 0, credit: 0, ...values, accountType };
}

/** The row keys of a period result: sections in order, accounts in order. */
function shape(result: AccountReportPeriodResult): unknown {
  return result.sections.map((section) => ({
    accountType: section.accountType,
    accounts: section.lines.map((line) => line.accountId),
  }));
}

describe('account-type split', () => {
  test('the profit and loss keeps only income and expense account types', () => {
    const report = computeAccountReport({
      kind: 'profit_and_loss',
      period: PERIOD,
      lines: ALL_ACCOUNT_TYPES.map((accountType, index) =>
        moveLine(accountType, { accountId: index + 1, debit: 1 }),
      ),
    });
    expect(report.current.sections.map((section) => section.accountType)).toEqual([
      'income',
      'income_other',
      'expense',
      'expense_other',
      'expense_depreciation',
      'expense_direct_cost',
    ]);
    expect(report.current.totals).toEqual({ debit: 6, credit: 0, balance: 6 });
  });

  test('the balance sheet keeps only asset, liability and equity account types', () => {
    const report = computeAccountReport({
      kind: 'balance_sheet',
      period: PERIOD,
      lines: ALL_ACCOUNT_TYPES.map((accountType, index) =>
        moveLine(accountType, { accountId: index + 1, credit: 1 }),
      ),
    });
    expect(report.current.sections.map((section) => section.accountType)).toEqual(
      BALANCE_SHEET_TYPES,
    );
    expect(report.current.totals).toEqual({ debit: 0, credit: 13, balance: -13 });
  });

  test('off-balance accounts are in neither statement', () => {
    const lines = [moveLine('off_balance', { accountId: 99, debit: 1000 })];
    for (const kind of ['profit_and_loss', 'balance_sheet'] as const) {
      const report = computeAccountReport({ kind, period: PERIOD, lines });
      expect(report.current.sections).toEqual([]);
      expect(report.current.totals).toEqual({ debit: 0, credit: 0, balance: 0 });
    }
  });
});

describe('folding by account type and account', () => {
  test('lines of one account fold into one report line with debit, credit and balance', () => {
    const report = computeAccountReport({
      kind: 'profit_and_loss',
      period: PERIOD,
      lines: [
        moveLine('income', { accountId: 7, date: '2026-02-10', credit: 100 }),
        moveLine('income', { accountId: 7, date: '2026-03-10', debit: 5, credit: 20 }),
        moveLine('income', { accountId: 8, credit: 1 }),
        moveLine('expense', { accountId: 9, debit: 4 }),
      ],
    });
    expect(report.current.sections).toHaveLength(2);
    expect(report.current.sections[0]).toEqual({
      accountType: 'income',
      lines: [
        { accountType: 'income', accountId: 7, debit: 5, credit: 120, balance: -115 },
        { accountType: 'income', accountId: 8, debit: 0, credit: 1, balance: -1 },
      ],
      totals: { debit: 5, credit: 121, balance: -116 },
    });
    expect(report.current.sections[1].totals).toEqual({ debit: 4, credit: 0, balance: 4 });
    expect(report.current.totals).toEqual({ debit: 9, credit: 121, balance: -112 });
  });

  test('an empty line set gives no sections and zero totals', () => {
    const report = computeAccountReport({ kind: 'profit_and_loss', period: PERIOD, lines: [] });
    expect(report.current).toEqual({
      period: PERIOD,
      sections: [],
      totals: { debit: 0, credit: 0, balance: 0 },
    });
    expect(report.previous).toBeNull();
  });
});

describe('date range', () => {
  test('the range is inclusive and excludes out-of-range lines', () => {
    const period = { dateFrom: '2026-01-01', dateTo: '2026-01-31' };
    const report = computeAccountReport({
      kind: 'balance_sheet',
      period,
      lines: [
        moveLine('asset_current', { date: '2025-12-31', debit: 1 }),
        moveLine('asset_current', { date: '2026-01-01', debit: 2 }),
        moveLine('asset_current', { date: '2026-01-31', debit: 4 }),
        moveLine('asset_current', { date: '2026-02-01', debit: 8 }),
      ],
    });
    expect(report.current.totals).toEqual({ debit: 6, credit: 0, balance: 6 });
  });

  test('a period whose start is after its end is rejected', () => {
    expect(() =>
      computeAccountReport({
        kind: 'profit_and_loss',
        period: { dateFrom: '2026-02-01', dateTo: '2026-01-31' },
        lines: [],
      }),
    ).toThrow('dateFrom is after dateTo');
    expect(() =>
      computeAccountReport({
        kind: 'profit_and_loss',
        period: { dateFrom: '2026-02-30', dateTo: '2026-03-01' },
        lines: [],
      }),
    ).toThrow('invalid calendar date');
  });
});

describe('previous-period comparison', () => {
  const period = { dateFrom: '2026-02-01', dateTo: '2026-02-28' };
  const lines = [
    moveLine('income', { accountId: 1, date: '2026-02-10', credit: 50 }),
    moveLine('income', { accountId: 1, date: '2026-01-10', credit: 30 }),
    moveLine('expense', { accountId: 2, date: '2026-01-20', debit: 7 }),
  ];

  test('the previous period is the same number of days before the range', () => {
    const report = computeAccountReport({
      kind: 'profit_and_loss',
      period,
      lines,
      comparePreviousPeriod: true,
    });
    expect(report.current.period).toEqual(period);
    expect(report.previous?.period).toEqual({ dateFrom: '2026-01-04', dateTo: '2026-01-31' });
    expect(report.current.totals).toEqual({ debit: 0, credit: 50, balance: -50 });
    expect(report.previous?.totals).toEqual({ debit: 7, credit: 30, balance: -23 });
  });

  test('both periods have the same rows, zero-filled where a period has no line', () => {
    const report = computeAccountReport({
      kind: 'profit_and_loss',
      period,
      lines,
      comparePreviousPeriod: true,
    });
    expect(shape(report.previous as AccountReportPeriodResult)).toEqual(shape(report.current));
    expect(shape(report.current)).toEqual([
      { accountType: 'income', accounts: [1] },
      { accountType: 'expense', accounts: [2] },
    ]);
    const currentExpense = report.current.sections.find(
      (section) => section.accountType === 'expense',
    );
    expect(currentExpense?.lines).toEqual([
      { accountType: 'expense', accountId: 2, debit: 0, credit: 0, balance: 0 },
    ]);
  });

  test('the previous period length follows the calendar', () => {
    const report = computeAccountReport({
      kind: 'profit_and_loss',
      period: { dateFrom: '2026-03-01', dateTo: '2026-03-31' },
      lines: [],
      comparePreviousPeriod: true,
    });
    expect(report.previous?.period).toEqual({ dateFrom: '2026-01-29', dateTo: '2026-02-28' });
  });

  test('no comparison column without the flag', () => {
    const report = computeAccountReport({ kind: 'profit_and_loss', period, lines });
    expect(report.previous).toBeNull();
  });
});
