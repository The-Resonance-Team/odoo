import { describe, expect, test } from 'bun:test';
import {
  formatTbaiDate,
  formatTbaiFloat,
  formatTbaiTime,
  madridParts,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('formatTbaiFloat (l10n_es_edi_tbai_document.py:346-348)', () => {
  test('rounds then formats with the requested precision', () => {
    expect(formatTbaiFloat(4840)).toBe('4840.00');
    expect(formatTbaiFloat(1190.64)).toBe('1190.64');
    expect(formatTbaiFloat(0.5)).toBe('0.50');
    expect(formatTbaiFloat(123.456789, 8)).toBe('123.45678900');
    expect(formatTbaiFloat(10.005)).toBe('10.01');
  });

  test('a value that rounds to zero is printed without a sign', () => {
    expect(formatTbaiFloat(-0.001)).toBe('0.00');
  });
});

describe('madridParts and the date/time formats (l10n_es_edi_tbai_document.py:357-358)', () => {
  test('winter time is UTC+1', () => {
    const winter = new Date('2025-01-01T00:00:00Z');
    expect(madridParts(winter)).toEqual({
      day: 1,
      month: 1,
      year: 2025,
      hour: 1,
      minute: 0,
      second: 0,
    });
    expect(formatTbaiDate(winter)).toBe('01-01-2025');
    expect(formatTbaiTime(winter)).toBe('01:00:00');
  });

  test('summer time is UTC+2', () => {
    const summer = new Date('2025-07-01T10:11:12Z');
    expect(madridParts(summer).hour).toBe(12);
    expect(formatTbaiTime(summer)).toBe('12:11:12');
  });

  test('the Madrid calendar day can differ from the UTC day', () => {
    const late = new Date('2025-01-01T23:30:00Z');
    expect(formatTbaiDate(late)).toBe('02-01-2025');
    expect(formatTbaiTime(late)).toBe('00:30:00');
  });
});
