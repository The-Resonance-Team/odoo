import { describe, expect, test } from 'bun:test';
import { getAccountingDate } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py:7557-7594
// (_get_accounting_date). Purchase documents move a past invoice date to the
// end of the period selected by the sequence reset; sale documents only move
// for a violated lock date.

describe('getAccountingDate', () => {
  test('a purchase invoice in a past month moves to the month end', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-15',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'in_invoice',
      }),
    ).toBe('2026-03-31');
  });

  test('a purchase invoice in the current month moves to today', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-06-05',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'in_invoice',
      }),
    ).toBe('2026-06-20');
  });

  test('a yearly sequence in a past year moves to December 31', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2025-05-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'in_invoice',
        highestName: 'BILL/2025/0007',
      }),
    ).toBe('2025-12-31');
  });

  test('a yearly sequence in the current year moves to today when later', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-02-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'in_invoice',
        highestName: 'BILL/2026/0007',
      }),
    ).toBe('2026-06-20');
  });

  test('a sale invoice with a lock date moves to the end of the first open month', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'out_invoice',
        lockDates: { fiscalyearLockDate: '2026-04-30' },
      }),
    ).toBe('2026-05-31');
  });

  test('a sale invoice with a lock date and a monthly sequence uses the month end', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'out_invoice',
        highestName: 'INV/2026/03/0001',
        lockDates: { fiscalyearLockDate: '2026-04-30' },
      }),
    ).toBe('2026-05-31');
  });

  test('a sale invoice with a lock date and a yearly sequence uses min(today, year end)', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'out_invoice',
        highestName: 'INV/2026/0001',
        lockDates: { fiscalyearLockDate: '2026-04-30' },
      }),
    ).toBe('2026-06-20');
  });

  test('a sale invoice with a lock date and a fixed sequence keeps the day after the lock', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-10',
        hasTax: false,
        today: '2026-06-20',
        moveType: 'out_invoice',
        highestName: 'INV0001',
        lockDates: { fiscalyearLockDate: '2026-04-30' },
      }),
    ).toBe('2026-05-01');
  });

  test('the latest violated lock date is used', () => {
    expect(
      getAccountingDate({
        invoiceDate: '2026-03-10',
        hasTax: true,
        today: '2026-06-20',
        moveType: 'out_invoice',
        highestName: 'INV0001',
        lockDates: { fiscalyearLockDate: '2026-06-30', taxLockDate: '2026-04-30' },
      }),
    ).toBe('2026-07-01');
  });

  test('a precomputed lock list is used, but an empty list is recomputed like Python or', () => {
    const input = {
      invoiceDate: '2026-03-10',
      hasTax: false,
      today: '2026-06-20',
      moveType: 'in_invoice' as const,
      lockDates: { fiscalyearLockDate: '2026-04-30' },
    };
    expect(getAccountingDate({ ...input, violatedLockDates: [] })).toBe('2026-05-31');
    expect(
      getAccountingDate({
        ...input,
        violatedLockDates: [{ date: '2026-06-30', field: 'fiscalyear_lock_date' }],
      }),
    ).toBe('2026-07-01');
  });
});
