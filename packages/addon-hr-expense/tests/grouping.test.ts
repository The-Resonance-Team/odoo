import { describe, expect, test } from 'bun:test';

import {
  computeDuplicateExpenseIds,
  computeNbAttachment,
  computeSameReceiptExpenseIds,
  computeSplitExpenseCount,
  type DuplicateExpenseRow,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _compute_same_receipt_expense_ids :882-904,
// _compute_duplicate_expense_ids :906-930, _compute_split_expense_count
// :727-741 and _compute_nb_attachment :944-954.
// hr_expense ships no direct test for the duplicate/same-receipt computes, so
// the cases derive from the source; the split flow is tested at
// addons/hr_expense/tests/test_expenses.py:236-334.

describe('computeSameReceiptExpenseIds (:882-904)', () => {
  const byChecksum = new Map<string, readonly bigint[]>([
    ['aaa', [1n, 2n]],
    ['bbb', [2n, 3n]],
  ]);

  test('expenses sharing a checksum get the whole checksum group', () => {
    const result = computeSameReceiptExpenseIds({
      expenses: [
        { id: 1n, attachmentChecksums: ['aaa'], splitExpenseOriginId: null },
        { id: 2n, attachmentChecksums: ['aaa', 'bbb'], splitExpenseOriginId: null },
      ],
      expenseIdsByChecksum: byChecksum,
    });
    expect(result.get(1n)).toEqual([2n]);
    expect(result.get(2n)).toEqual([1n, 3n]);
  });

  test('an expense without attachment or a split child is cleared', () => {
    const result = computeSameReceiptExpenseIds({
      expenses: [
        { id: 4n, attachmentChecksums: [], splitExpenseOriginId: null },
        { id: 5n, attachmentChecksums: ['aaa'], splitExpenseOriginId: 1n },
      ],
      expenseIdsByChecksum: byChecksum,
    });
    expect(result.get(4n)).toEqual([]);
    expect(result.get(5n)).toEqual([]);
  });

  test('the checksum group must contain the expense itself', () => {
    // Odoo's set.remove raises KeyError in that case; the port throws.
    expect(() =>
      computeSameReceiptExpenseIds({
        expenses: [{ id: 9n, attachmentChecksums: ['aaa'], splitExpenseOriginId: null }],
        expenseIdsByChecksum: byChecksum,
      }),
    ).toThrow('attachment checksum group does not contain expense 9');
  });
});

describe('computeDuplicateExpenseIds (:906-930)', () => {
  const row = (id: bigint, overrides: Partial<DuplicateExpenseRow> = {}): DuplicateExpenseRow => ({
    id,
    employeeId: 20n,
    productId: 30n,
    date: '2022-01-25',
    totalAmountCurrency: 100,
    companyId: 1n,
    currencyId: 2n,
    ...overrides,
  });

  test('a group with several ids is assigned to each selected expense', () => {
    const table = [row(1n), row(2n)];
    expect([...computeDuplicateExpenseIds({ table, expenseIds: [1n] })]).toEqual([[1n, [1n, 2n]]]);
    const both = computeDuplicateExpenseIds({ table, expenseIds: [1n, 2n] });
    expect(both.get(1n)).toEqual([1n, 2n]);
    expect(both.get(2n)).toEqual([1n, 2n]);
  });

  test('a different key is not a duplicate', () => {
    const table = [row(1n), row(2n, { date: '2022-01-26' })];
    expect(computeDuplicateExpenseIds({ table, expenseIds: [1n, 2n] }).size).toBe(0);
  });

  test('a zero currency total is filtered out', () => {
    const table = [row(1n, { totalAmountCurrency: 0 }), row(2n, { totalAmountCurrency: 0 })];
    expect(computeDuplicateExpenseIds({ table, expenseIds: [1n, 2n] }).size).toBe(0);
  });

  test('a NULL join field never matches, like SQL equality', () => {
    const table = [row(1n, { date: null }), row(2n, { date: null })];
    expect(computeDuplicateExpenseIds({ table, expenseIds: [1n, 2n] }).size).toBe(0);
  });

  test('null employee or product is filtered out', () => {
    const table = [row(1n, { employeeId: null }), row(2n, { employeeId: null })];
    expect(computeDuplicateExpenseIds({ table, expenseIds: [1n, 2n] }).size).toBe(0);
  });
});

describe('computeSplitExpenseCount (:727-741)', () => {
  test('a split origin counts its siblings, 0 without origin', () => {
    const countByOriginId = new Map([[10n, 2]]);
    expect(computeSplitExpenseCount({ splitExpenseOriginId: 10n, countByOriginId })).toBe(2);
    expect(computeSplitExpenseCount({ splitExpenseOriginId: 11n, countByOriginId })).toBe(0);
    expect(computeSplitExpenseCount({ splitExpenseOriginId: null, countByOriginId })).toBe(0);
  });
});

describe('computeNbAttachment (:944-954)', () => {
  test('the origin record attachments, 0 for a new record', () => {
    const countByResId = new Map([[10n, 3]]);
    expect(computeNbAttachment({ originId: 10n, countByResId })).toBe(3);
    expect(computeNbAttachment({ originId: 11n, countByResId })).toBe(0);
    expect(computeNbAttachment({ originId: null, countByResId })).toBe(0);
  });
});
