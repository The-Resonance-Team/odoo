import { describe, expect, test } from 'bun:test';
import { computeMoveNames, computeNamePlaceholder } from '@odoo/addon-account';
import type { NamePlaceholderInput } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py:999-1027
// (_compute_name, _compute_name_placeholder) and sequence_mixin.py:139-159,
// 194-226, 350-390, 451-476.

function placeholder(overrides: Partial<NamePlaceholderInput> = {}): string | null {
  return computeNamePlaceholder({
    journalCode: 'INV',
    journalType: 'sale',
    date: '2026-03-15',
    today: '2026-06-20',
    moveType: 'out_invoice',
    name: null,
    lastSequence: null,
    ...overrides,
  });
}

describe('computeNamePlaceholder', () => {
  test('a sale journal uses an annual five-digit sequence', () => {
    // _get_starting_sequence: sale journals use CODE/YYYY/00000.
    expect(placeholder()).toBe('INV/2026/00001');
  });

  test('a purchase journal uses a monthly four-digit sequence', () => {
    expect(
      placeholder({ journalCode: 'BILL', journalType: 'purchase', moveType: 'in_invoice' }),
    ).toBe('BILL/2026/03/0001');
  });

  test('a general journal uses a monthly four-digit sequence', () => {
    expect(placeholder({ journalCode: 'MISC', journalType: 'general', moveType: 'entry' })).toBe(
      'MISC/2026/03/0001',
    );
  });

  test('bank journals use the annual five-digit sequence', () => {
    expect(placeholder({ journalCode: 'BNK', journalType: 'bank', moveType: 'entry' })).toBe(
      'BNK/2026/00001',
    );
  });

  test('a refund sequence prefixes R', () => {
    expect(placeholder({ refundSequence: true, moveType: 'out_refund' })).toBe('RINV/2026/00001');
  });

  test('a payment sequence with an origin payment prefixes P', () => {
    expect(
      placeholder({
        journalCode: 'BNK',
        journalType: 'bank',
        moveType: 'entry',
        paymentSequence: true,
        originPaymentId: 5n,
      }),
    ).toBe('PBNK/2026/00001');
  });

  test('the is_payment context also prefixes P', () => {
    expect(
      placeholder({ journalCode: 'BNK', journalType: 'bank', moveType: 'entry', isPayment: true }),
    ).toBe('PBNK/2026/00001');
  });

  test('self-billing includes the commercial partner id', () => {
    expect(
      placeholder({
        journalCode: 'MISC',
        journalType: 'general',
        moveType: 'entry',
        isSelfBilling: true,
        partnerId: 7n,
        commercialPartnerId: 42n,
      }),
    ).toBe('MISC00042/2026/03/0001');
  });

  test('a staggered fiscal year uses a two-year part and a four-digit sequence', () => {
    // Fiscal year ending June 30: July 2025 to June 2026 is 25-26.
    expect(
      placeholder({
        date: '2026-03-15',
        fiscalYearEndDay: 30,
        fiscalYearEndMonth: 6,
      }),
    ).toBe('INV/25-26/0001');
  });

  test('an existing move name has no placeholder', () => {
    expect(placeholder({ name: 'INV/2026/00007' })).toBeNull();
  });

  test('a move without a date has no placeholder', () => {
    expect(placeholder({ date: null })).toBeNull();
  });

  test('a journal with a last sequence has no placeholder', () => {
    expect(placeholder({ lastSequence: 'INV/2026/00007' })).toBeNull();
  });

  test('the slash placeholder name counts as unnamed', () => {
    expect(placeholder({ name: '/' })).toBe('INV/2026/00001');
  });
});

describe('computeMoveNames', () => {
  test('a cancelled move keeps its name', () => {
    expect(
      computeMoveNames([
        { originId: 1n, date: '2026-03-01', state: 'cancel', name: 'INV/2026/00001' },
      ]),
    ).toEqual([{ name: 'INV/2026/00001', setNextSequence: false }]);
  });

  test('a posted unnamed dated move asks for the next sequence', () => {
    expect(
      computeMoveNames([{ originId: 1n, date: '2026-03-01', state: 'posted', name: null }]),
    ).toEqual([{ name: null, setNextSequence: true }]);
  });

  test('a draft unnamed move does not ask for the next sequence', () => {
    expect(
      computeMoveNames([{ originId: 1n, date: '2026-03-01', state: 'draft', name: null }]),
    ).toEqual([{ name: null, setNextSequence: false }]);
  });

  test('a not-posted-before move whose sequence does not match its date is reset', () => {
    expect(
      computeMoveNames([
        {
          originId: 1n,
          date: '2026-04-15',
          state: 'posted',
          name: 'INV/2026/03/0001',
          postedBefore: false,
        },
      ]),
    ).toEqual([{ name: null, setNextSequence: false }]);
  });

  test('a posted-before move keeps a mismatched sequence', () => {
    expect(
      computeMoveNames([
        {
          originId: 1n,
          date: '2026-04-15',
          state: 'posted',
          name: 'INV/2026/03/0001',
          postedBefore: true,
        },
      ]),
    ).toEqual([{ name: 'INV/2026/03/0001', setNextSequence: false }]);
  });

  test('a monthly sequence matches its own month and a yearly sequence its own year', () => {
    const [monthly] = computeMoveNames([
      { originId: 1n, date: '2026-03-15', state: 'posted', name: 'INV/2026/03/0001' },
    ]);
    const [yearly] = computeMoveNames([
      { originId: 1n, date: '2026-12-31', state: 'posted', name: 'INV/2026/0001' },
    ]);
    expect(monthly.name).toBe('INV/2026/03/0001');
    expect(yearly.name).toBe('INV/2026/0001');
  });

  test('records are processed in (date, ref, origin id) order', () => {
    const results = computeMoveNames([
      { originId: 2n, date: '2026-02-01', state: 'cancel', name: 'B' },
      { originId: 1n, date: '2026-01-01', state: 'cancel', name: 'A' },
    ]);
    expect(results.map((result) => result.name)).toEqual(['A', 'B']);
  });

  test('the ref then the origin id break date ties', () => {
    const results = computeMoveNames([
      { originId: 3n, date: '2026-01-01', ref: 'B', state: 'cancel', name: 'third' },
      { originId: 2n, date: '2026-01-01', ref: 'A', state: 'cancel', name: 'second' },
      { originId: 1n, date: '2026-01-01', ref: 'A', state: 'cancel', name: 'first' },
    ]);
    expect(results.map((result) => result.name)).toEqual(['first', 'second', 'third']);
  });
});
