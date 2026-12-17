import { describe, expect, test } from 'bun:test';

import {
  computeDebitSequence,
  computeStartingSequence,
  countDebitNotes,
  debitOriginFilter,
} from '@odoo/addon-account-debit-note';

// Source: odoo-old/addons/account_debit_note/models/account_journal.py and
// models/account_move.py (Odoo 20 @ 67611077d3ee).
describe('_compute_debit_sequence (account_journal.py:15-18)', () => {
  test('sale and purchase journals get their own sequence', () => {
    expect(computeDebitSequence('sale')).toBe(true);
    expect(computeDebitSequence('purchase')).toBe(true);
    expect(computeDebitSequence('bank')).toBe(false);
    expect(computeDebitSequence(null)).toBe(false);
  });
});

describe('_get_last_sequence_domain (account_move.py:38-42)', () => {
  test('the debit origin filter only applies with a dedicated sequence', () => {
    expect(debitOriginFilter({ debitSequence: false, hasDebitOrigin: true })).toBeNull();
    expect(debitOriginFilter({ debitSequence: true, hasDebitOrigin: true })).toBe('notNull');
    expect(debitOriginFilter({ debitSequence: true, hasDebitOrigin: false })).toBe('null');
  });
});

describe('_get_starting_sequence (account_move.py:44-52)', () => {
  test('a debit note on an invoice in a debit-sequence journal starts with D', () => {
    expect(
      computeStartingSequence('INV/2020/00001', {
        debitSequence: true,
        hasDebitOrigin: true,
        moveType: 'out_invoice',
      }),
    ).toBe('DINV/2020/00001');
    expect(
      computeStartingSequence('BILL/2020/00001', {
        debitSequence: true,
        hasDebitOrigin: true,
        moveType: 'in_invoice',
      }),
    ).toBe('DBILL/2020/00001');
  });

  test('otherwise the sequence is unchanged', () => {
    const unchanged = 'INV/2020/00001';
    expect(
      computeStartingSequence(unchanged, {
        debitSequence: false,
        hasDebitOrigin: true,
        moveType: 'out_invoice',
      }),
    ).toBe(unchanged);
    expect(
      computeStartingSequence(unchanged, {
        debitSequence: true,
        hasDebitOrigin: false,
        moveType: 'out_invoice',
      }),
    ).toBe(unchanged);
    expect(
      computeStartingSequence(unchanged, {
        debitSequence: true,
        hasDebitOrigin: true,
        moveType: 'out_refund',
      }),
    ).toBe(unchanged);
  });
});

describe('_compute_debit_count (account_move.py:16-22)', () => {
  test('counts per origin and defaults to zero', () => {
    const counts = countDebitNotes(
      [
        { originId: 1, count: 2 },
        { originId: 3, count: 1 },
      ],
      [1, 2, 3],
    );
    expect([...counts.entries()]).toEqual([
      [1, 2],
      [2, 0],
      [3, 1],
    ]);
  });
});
