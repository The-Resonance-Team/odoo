import { describe, expect, test } from 'bun:test';

import { formatDecimalizedNumber } from '../index';

describe('formatDecimalizedNumber (tools.misc, decimal=0 for leads)', () => {
  test('small counts stay plain', () => {
    expect(formatDecimalizedNumber(0, 0)).toBe('0');
    expect(formatDecimalizedNumber(42, 0)).toBe('42');
    expect(formatDecimalizedNumber(999, 0)).toBe('999');
  });

  test('thousands become k', () => {
    expect(formatDecimalizedNumber(1000, 0)).toBe('1k');
    expect(formatDecimalizedNumber(1234, 0)).toBe('1k');
    expect(formatDecimalizedNumber(123456, 0)).toBe('123k');
  });

  test('millions become M', () => {
    expect(formatDecimalizedNumber(1234567, 0)).toBe('1M');
  });

  test('decimals drop trailing zeros', () => {
    expect(formatDecimalizedNumber(123456.789, 1)).toBe('123.5k');
    expect(formatDecimalizedNumber(123000.789, 1)).toBe('123k');
  });

  test('negative values', () => {
    expect(formatDecimalizedNumber(-123456.789, 1)).toBe('-123.5k');
  });
});
