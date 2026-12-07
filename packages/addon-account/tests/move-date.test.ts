import { describe, expect, test } from 'bun:test';
import { computeMoveDate } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py:906-921
// (_compute_date).

describe('computeMoveDate', () => {
  test('a non-invoice entry keeps its date', () => {
    expect(
      computeMoveDate({
        date: '2026-03-01',
        moveType: 'entry',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-01');
  });

  test('a non-invoice entry without a date falls back to today', () => {
    expect(
      computeMoveDate({
        date: null,
        moveType: 'entry',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-06-20');
  });

  test('a sale invoice uses invoice_date over date', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-01',
        date: '2026-02-01',
        moveType: 'out_invoice',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-01');
  });

  test('a sale invoice without invoice_date keeps its date', () => {
    expect(
      computeMoveDate({
        invoiceDate: null,
        date: '2026-02-01',
        moveType: 'out_invoice',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-02-01');
  });

  test('a sale invoice ignores lock dates in _compute_date, which only calls _get_accounting_date for non-sale documents', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-10',
        date: '2026-03-10',
        moveType: 'out_invoice',
        hasTax: false,
        today: '2026-06-20',
        lockDates: { fiscalyearLockDate: '2026-04-30' },
      }),
    ).toBe('2026-03-10');
  });

  test('a purchase invoice runs _get_accounting_date', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-15',
        date: null,
        moveType: 'in_invoice',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-31');
  });

  test('a purchase invoice returns the accounting date when it differs from date', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-15',
        date: '2026-03-01',
        moveType: 'in_invoice',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-31');
  });

  test('a purchase invoice keeps date when the accounting date equals it', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-15',
        date: '2026-03-31',
        moveType: 'in_invoice',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-31');
  });

  test('a purchase receipt is an invoice with receipts and follows the purchase branch', () => {
    expect(
      computeMoveDate({
        invoiceDate: '2026-03-15',
        date: null,
        moveType: 'in_receipt',
        hasTax: false,
        today: '2026-06-20',
      }),
    ).toBe('2026-03-31');
  });
});
