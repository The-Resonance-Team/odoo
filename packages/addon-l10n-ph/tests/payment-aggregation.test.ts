import { describe, expect, test } from 'bun:test';

import {
  aggregateBillLinesWithTotals,
  paymentJournalEntriesWithTotals,
  type PhPaymentLine,
} from '@odoo/addon-l10n-ph';

const line = (account_id: number, move_name: string, debit: number, credit = 0): PhPaymentLine => ({
  account_id,
  move_name,
  debit,
  credit,
});

describe('aggregateBillLinesWithTotals (_get_aggregated_bill_lines_with_totals)', () => {
  test('groups by account and move name in first-seen order', () => {
    const result = aggregateBillLinesWithTotals(
      [
        line(1, 'BILL/1', 10, 0),
        line(2, 'BILL/2', 0, 5),
        line(1, 'BILL/1', 2.5, 0),
        line(2, 'BILL/2', 0, 1.25),
      ],
      0.01,
    );
    expect(result.lines).toEqual([
      { account_id: 1, move_name: 'BILL/1', debit: 12.5, credit: 0 },
      { account_id: 2, move_name: 'BILL/2', debit: 0, credit: 6.25 },
    ]);
    expect(result.total_debit).toBe(12.5);
    expect(result.total_credit).toBe(6.25);
  });

  test('rounds after every addition, not once at the end', () => {
    // 0.005 rounds to 0.01 on its own, so two additions give 0.02 while the
    // plain sum 0.01 would round to 0.01.
    const result = aggregateBillLinesWithTotals(
      [line(1, 'BILL/1', 0.005), line(1, 'BILL/1', 0.005)],
      0.01,
    );
    expect(result.lines[0]?.debit).toBe(0.02);
    expect(result.total_debit).toBe(0.02);
  });

  test('the same move name on another account stays a separate row', () => {
    const result = aggregateBillLinesWithTotals([line(1, 'BILL/1', 1), line(2, 'BILL/1', 2)], 0.01);
    expect(result.lines).toHaveLength(2);
  });

  test('an empty input has zero totals', () => {
    expect(aggregateBillLinesWithTotals([], 0.01)).toEqual({
      lines: [],
      total_debit: 0,
      total_credit: 0,
    });
  });
});

describe('paymentJournalEntriesWithTotals (_get_payment_journal_entries_with_totals)', () => {
  test('totals a journal entry move, rounding each column once after summing', () => {
    const lines = [line(1, 'MISC/1', 0.005), line(2, 'MISC/1', 0.005, 1.005)];
    const result = paymentJournalEntriesWithTotals({ move_type: 'entry', lines }, 0.01);
    expect(result.lines).toBe(lines);
    expect(result.total_debit).toBe(0.01);
    expect(result.total_credit).toBe(1.01);
  });

  test('is empty when the move is not an entry', () => {
    expect(
      paymentJournalEntriesWithTotals(
        { move_type: 'out_invoice', lines: [line(1, 'INV/1', 5)] },
        0.01,
      ),
    ).toEqual({
      lines: [],
      total_debit: 0,
      total_credit: 0,
    });
    expect(paymentJournalEntriesWithTotals(null, 0.01)).toEqual({
      lines: [],
      total_debit: 0,
      total_credit: 0,
    });
  });
});
