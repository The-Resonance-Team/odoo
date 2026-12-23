import { describe, expect, test } from 'bun:test';

import { formatDate, formatPhoneNumber } from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
// (format_date :305-311, format_phone_number :313-317).

describe('formatDate', () => {
  test('seconds since epoch in milliseconds, millisecond digits dropped', () => {
    expect(formatDate(new Date('2026-01-01T00:00:00.000Z'))).toBe(1767225600000);
    expect(formatDate(new Date('2026-01-01T00:00:00.987Z'))).toBe(1767225600000);
  });

  test('an unset date is 0', () => {
    expect(formatDate(null)).toBe(0);
    expect(formatDate(undefined)).toBe(0);
  });
});

describe('formatPhoneNumber', () => {
  test('+ becomes 00 and non-digits are removed', () => {
    expect(formatPhoneNumber('+84 912-345-678')).toBe('0084912345678');
    expect(formatPhoneNumber('6266 1275')).toBe('62661275');
  });
});
