import { describe, expect, test } from 'bun:test';

import {
  addDays,
  formatSiiDate,
  getQuarterNumber,
  isInvoice,
  isOutbound,
  isPurchaseDocument,
  isRefund,
  isSaleDocument,
  regimeCodeAeat,
  sameSiiDay,
  siiDateParts,
  siiPeriod,
} from '../index';

describe('dates', () => {
  test('ISO strings and Dates both format as Odoo strftime', () => {
    expect(formatSiiDate('2019-01-02')).toBe('02-01-2019');
    expect(formatSiiDate(new Date('2019-12-31T00:00:00Z'))).toBe('31-12-2019');
    expect(siiDateParts('2019-03-04')).toEqual({ year: 2019, month: 3, day: 4 });
  });

  test('sameSiiDay ignores nothing but compares the calendar day', () => {
    expect(sameSiiDay('2019-01-01', '2019-01-01')).toBe(true);
    expect(sameSiiDay('2019-01-01', '2019-01-02')).toBe(false);
  });

  test('addDays crosses months and years', () => {
    expect(addDays('2019-01-05', -10)).toBe('2018-12-26');
    expect(addDays('2019-02-28', 1)).toBe('2019-03-01');
  });

  test('quarter number', () => {
    expect(
      [1, 3, 4, 6, 7, 9, 10, 12].map((m) =>
        getQuarterNumber(`2019-${String(m).padStart(2, '0')}-15`),
      ),
    ).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  test('siiPeriod follows the company periodicity', () => {
    expect(siiPeriod('2019-05-20', 'monthly')).toBe('05');
    expect(siiPeriod('2019-05-20', null)).toBe('05');
    expect(siiPeriod('2019-05-20', 'trimester')).toBe('2T');
  });
});

describe('regime and move helpers', () => {
  test('regimeCodeAeat strips the internal suffix', () => {
    expect(regimeCodeAeat('11_vf')).toBe('11');
    expect(regimeCodeAeat('01')).toBe('01');
    expect(regimeCodeAeat(null)).toBeNull();
    expect(regimeCodeAeat('')).toBeNull();
  });

  test('move type predicates', () => {
    expect(isSaleDocument('out_invoice')).toBe(true);
    expect(isSaleDocument('out_receipt')).toBe(false);
    expect(isSaleDocument('out_receipt', true)).toBe(true);
    expect(isPurchaseDocument('in_refund')).toBe(true);
    expect(isInvoice('in_receipt')).toBe(false);
    expect(isInvoice('in_receipt', true)).toBe(true);
    expect(isRefund('in_refund')).toBe(true);
    expect(isRefund('out_invoice')).toBe(false);
    // account_move.py:7417-7422: in_invoice and out_refund are "outbound".
    expect(isOutbound('in_invoice')).toBe(true);
    expect(isOutbound('out_refund')).toBe(true);
    expect(isOutbound('out_invoice')).toBe(false);
  });
});
