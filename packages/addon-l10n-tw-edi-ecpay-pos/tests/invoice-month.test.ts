import { describe, expect, test } from 'bun:test';

import { invoiceMonth } from '@odoo/addon-l10n-tw-edi-ecpay-pos';

describe('Taiwanese invoice month', () => {
  // Odoo test_03_invoice_month_calculation (tests/test_edi_pos_order.py:123-135).
  test('Odoo test vectors', () => {
    expect(invoiceMonth('2026-01-15 10:00:00')).toBe('115年1-2月');
    expect(invoiceMonth('2026-02-15 10:00:00')).toBe('115年1-2月');
    expect(invoiceMonth('2026-11-15 10:00:00')).toBe('115年11-12月');
    expect(invoiceMonth('2026-12-15 10:00:00')).toBe('115年11-12月');
  });

  test('the docstring example 2026-05 is 115年5-6月, and every odd month opens a period', () => {
    expect(invoiceMonth('2026-05-06 15:00:00')).toBe('115年5-6月');
    expect(invoiceMonth('2026-03-01 00:00:00')).toBe('115年3-4月');
    expect(invoiceMonth('2026-07-31 23:59:59')).toBe('115年7-8月');
    expect(invoiceMonth('2026-09-01 00:00:00')).toBe('115年9-10月');
  });

  test('the Minguo year is the Western year minus 1911', () => {
    expect(invoiceMonth('2027-01-01 00:00:00')).toBe('116年1-2月');
    expect(invoiceMonth('1912-01-01 00:00:00')).toBe('1年1-2月');
  });

  test('unpadded fields parse like strptime', () => {
    expect(invoiceMonth('2026-1-5 1:2:3')).toBe('115年1-2月');
  });

  test('an impossible or malformed date throws', () => {
    expect(() => invoiceMonth('2026-02-30 10:00:00')).toThrow();
    expect(() => invoiceMonth('2026-13-01 10:00:00')).toThrow();
    expect(() => invoiceMonth('not a date')).toThrow();
    expect(() => invoiceMonth('2026-01-15')).toThrow();
  });
});
