import { describe, expect, test } from 'bun:test';

import { formatDate, formatPhoneNumber } from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
// (Odoo 20 @ 67611077d3ee). format_date is exercised by the frozen
// 2024-01-01 vectors of test_edi.py (invoiceIssuedDate 1704067200000).

describe('formatDate (sinvoice_service.py:305-311)', () => {
  test('epoch seconds as milliseconds', () => {
    expect(formatDate(new Date('2024-01-01T00:00:00Z'))).toBe(1704067200000);
  });

  test('sub-second digits are dropped', () => {
    expect(formatDate(new Date('2024-01-01T00:00:00.999Z'))).toBe(1704067200000);
  });

  test('no date is 0', () => {
    expect(formatDate(null)).toBe(0);
    expect(formatDate(undefined)).toBe(0);
  });
});

describe('formatPhoneNumber (sinvoice_service.py:313-317)', () => {
  test("Odoo's VN phone vectors lose their spaces", () => {
    expect(formatPhoneNumber('3825 7670')).toBe('38257670');
    expect(formatPhoneNumber('6266 1275')).toBe('62661275');
  });

  test("'+' becomes '00' and other characters are removed", () => {
    expect(formatPhoneNumber('+84 912-345-678')).toBe('0084912345678');
    expect(formatPhoneNumber('(024) 3825 7670')).toBe('02438257670');
  });

  test('letters leave only the digits', () => {
    expect(formatPhoneNumber('abc')).toBe('');
    expect(formatPhoneNumber('call 123')).toBe('123');
  });
});
