import { describe, expect, test } from 'bun:test';

import { computeAccountingDate } from '../index';
import type { AccountingDateValues } from '../index';

// Odoo 20 source: account_journal.py:524-530 (_compute_accounting_date),
// account_move.py:7557-7597 (_get_accounting_date).

function accountingDate(overrides: Partial<AccountingDateValues> = {}): string {
  return computeAccountingDate({
    moveType: 'entry',
    moveDate: '2019-05-12',
    today: '2020-01-15',
    hasPreviousSequence: true,
    numberReset: 'never',
    ...overrides,
  });
}

describe('computeAccountingDate without a lock date', () => {
  test('a sale document keeps its date', () => {
    expect(accountingDate({ moveType: 'out_invoice', numberReset: 'month' })).toBe('2019-05-12');
  });

  test('a non-sale move with a monthly reset goes to the end of its month', () => {
    // Odoo test_in_invoice_onchange_invoice_date (test_account_move_in_invoice.py:146-157):
    // tax_date 2019-03-31, invoice_date 2019-05-12 -> 2019-05-31.
    expect(accountingDate({ moveType: 'in_invoice', numberReset: 'month' })).toBe('2019-05-31');
    expect(accountingDate({ moveType: 'entry', numberReset: 'year_range_month' })).toBe(
      '2019-05-31',
    );
  });

  test('a non-sale move in the current month is at least today', () => {
    expect(
      accountingDate({ moveDate: '2020-02-10', today: '2020-01-15', numberReset: 'month' }),
    ).toBe('2020-02-10');
  });

  test('a non-sale move with a yearly reset goes to December 31 of its year', () => {
    expect(accountingDate({ moveDate: '2019-05-12', numberReset: 'year' })).toBe('2019-12-31');
    expect(
      accountingDate({ moveDate: '2020-02-10', today: '2020-01-15', numberReset: 'year' }),
    ).toBe('2020-02-10');
  });

  test('no previous sequence uses the monthly branch', () => {
    expect(accountingDate({ hasPreviousSequence: false, numberReset: 'never' })).toBe('2019-05-31');
  });

  test('never and year_range keep the move date for non-sale moves', () => {
    expect(accountingDate({ numberReset: 'never' })).toBe('2019-05-12');
    expect(accountingDate({ numberReset: 'year_range' })).toBe('2019-05-12');
  });
});

describe('computeAccountingDate with a violated lock date', () => {
  test('the move starts on the day after the last lock date', () => {
    expect(
      accountingDate({
        moveType: 'in_invoice',
        moveDate: '2019-02-10',
        lockDates: ['2019-03-31'],
        numberReset: 'month',
      }),
    ).toBe('2019-04-30');
    expect(
      accountingDate({
        moveType: 'entry',
        moveDate: '2019-06-15',
        lockDates: ['2019-05-31'],
        numberReset: 'month',
      }),
    ).toBe('2019-06-30');
  });

  test('a sale document with a yearly reset is capped at the year end', () => {
    // Odoo test_out_invoice_onchange_invoice_date (test_account_move_out_invoice.py:176-187):
    // tax_date 2019-03-31, invoice_date 2019-02-10 -> 2019-12-31.
    expect(
      accountingDate({
        moveType: 'out_invoice',
        moveDate: '2019-02-10',
        lockDates: ['2019-03-31'],
        numberReset: 'year',
      }),
    ).toBe('2019-12-31');
  });

  test('a sale document with a monthly reset is capped at the month end', () => {
    expect(
      accountingDate({
        moveType: 'out_refund',
        moveDate: '2019-02-10',
        lockDates: ['2019-03-31'],
        numberReset: 'month',
      }),
    ).toBe('2019-04-30');
  });

  test('a sale document without a previous sequence is capped at the month end', () => {
    expect(
      accountingDate({
        moveType: 'out_invoice',
        moveDate: '2019-02-10',
        lockDates: ['2019-03-31'],
        hasPreviousSequence: false,
        numberReset: 'year',
      }),
    ).toBe('2019-04-30');
  });

  test('the cap is today when today is earlier', () => {
    expect(
      accountingDate({
        moveType: 'out_invoice',
        moveDate: '2020-02-10',
        today: '2020-01-15',
        lockDates: ['2020-01-31'],
        numberReset: 'month',
      }),
    ).toBe('2020-01-15');
  });

  test('the last lock date of a chronological list wins', () => {
    expect(
      accountingDate({
        moveType: 'entry',
        moveDate: '2019-01-10',
        lockDates: ['2019-03-31', '2019-06-30'],
        numberReset: 'month',
      }),
    ).toBe('2019-07-31');
  });
});

describe('computeAccountingDate input validation', () => {
  test('a non ISO date is rejected', () => {
    expect(() => accountingDate({ moveDate: '12/05/2019' })).toThrow('invalid ISO date');
    expect(() => accountingDate({ moveDate: '2019-02-30' })).toThrow('invalid ISO date');
  });
});
