import { describe, expect, test } from 'bun:test';

import {
  convertStrDatetimeToDate,
  documentDateString,
  transportDocDateString,
} from '@odoo/addon-l10n-in-ewaybill';

describe('convertStrDatetimeToDate', () => {
  test('parses the three government date formats', () => {
    expect(convertStrDatetimeToDate('25/05/2025 11:59:00 PM')).toBe('2025-05-25');
    expect(convertStrDatetimeToDate('09/04/2025 23:59:59 ')).toBe('2025-04-09');
    expect(convertStrDatetimeToDate('2025-05-24 23:59:00')).toBe('2025-05-24');
  });

  test('returns null for empty and unrecognized values', () => {
    expect(convertStrDatetimeToDate(null)).toBeNull();
    expect(convertStrDatetimeToDate('')).toBeNull();
    expect(convertStrDatetimeToDate('not a date')).toBeNull();
  });

  test('throws on an impossible date where strptime raises', () => {
    expect(() => convertStrDatetimeToDate('31/02/2025 10:00:00')).toThrow(RangeError);
  });
});

describe('documentDateString', () => {
  test('formats as DD/MM/YYYY', () => {
    expect(documentDateString('2019-01-01 00:00:00')).toBe('01/01/2019');
  });

  test('shows the naive UTC timestamp in Kolkata (UTC+05:30)', () => {
    expect(documentDateString('2019-01-01 20:00:00')).toBe('02/01/2019');
    expect(documentDateString('2019-01-01 18:29:00')).toBe('01/01/2019');
    expect(documentDateString('2019-01-01 18:30:00')).toBe('02/01/2019');
  });

  test('falls back to "now" for an empty timestamp like context_today', () => {
    expect(documentDateString(null, new Date('2019-01-01T00:00:00Z'))).toBe('01/01/2019');
  });
});

describe('transportDocDateString', () => {
  test('formats a date as DD/MM/YYYY', () => {
    expect(transportDocDateString('2024-04-26')).toBe('26/04/2024');
  });

  test('keeps null empty so the transportation payload drops it', () => {
    expect(transportDocDateString(null)).toBeNull();
  });
});
