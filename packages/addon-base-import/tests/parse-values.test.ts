import { describe, expect, test } from 'bun:test';

import {
  ImportValidationError,
  inferSeparators,
  parseDateFromData,
  parseFloatFromData,
  stringifyDateLikeObjects,
} from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1336-1385, 1442-1472 and 1520-1529.

describe('inferSeparators (base_import.py:1358-1385)', () => {
  test('two distinct non-numbers: the duplicated one groups, the last one is decimal', () => {
    expect(inferSeparators('1.234,56', {})).toEqual(['.', ',']);
    expect(inferSeparators('1,234.56', {})).toEqual([',', '.']);
    expect(inferSeparators('1.234.567,89', {})).toEqual(['.', ',']);
  });

  test('one non-number falls back to the options or the defaults', () => {
    expect(inferSeparators('1234.5', {})).toEqual([' ', '.']);
    expect(
      inferSeparators('1234.5', { float_thousand_separator: ',', float_decimal_separator: '.' }),
    ).toEqual([',', '.']);
    expect(inferSeparators('1234', {})).toEqual([' ', '.']);
  });

  test('parentheses and signs are not separators', () => {
    expect(inferSeparators('(1.234,56)', {})).toEqual(['.', ',']);
    expect(inferSeparators('-1.234,56', {})).toEqual(['.', ',']);
  });
});

describe('parseFloatFromData (base_import.py:1336-1356)', () => {
  test('normalizes the separators to a dot decimal', () => {
    const data = [['1 234,56']];
    parseFloatFromData(data, 0, 'amount', {});
    expect(data).toEqual([['1234.56']]);
  });

  test('uses the given decimal separator', () => {
    const data = [['1,5']];
    parseFloatFromData(data, 0, 'amount', { float_decimal_separator: ',' });
    expect(data).toEqual([['1.5']]);
  });

  test('scientific notation is expanded', () => {
    const data = [['1.5E+3']];
    parseFloatFromData(data, 0, 'amount', {});
    expect(data).toEqual([['1500.000000']]);
  });

  test('a known currency symbol is stripped', () => {
    const data = [['$12.34']];
    parseFloatFromData(data, 0, 'amount', {}, { isKnownCurrency: () => true });
    expect(data).toEqual([['12.34']]);
  });

  test('empty values are skipped', () => {
    const data = [['  '], ['1.5']];
    parseFloatFromData(data, 0, 'amount', {});
    expect(data).toEqual([[''], ['1.5']]);
  });

  test('an invalid value raises with the column and value', () => {
    expect(() => parseFloatFromData([['abc']], 0, 'amount', {})).toThrow(
      'Column amount contains incorrect values (value: abc)',
    );
    try {
      parseFloatFromData([['abc']], 0, 'amount', {});
    } catch (error) {
      expect(error).toBeInstanceOf(ImportValidationError);
      expect((error as ImportValidationError).fieldPath).toEqual(['amount']);
    }
  });
});

describe('parseDateFromData (base_import.py:1442-1472)', () => {
  test('parses a date with the file format', () => {
    const data = [['02/01/2024']];
    parseDateFromData(data, 0, 'date', 'date', { date_format: '%d/%m/%Y' });
    expect(data).toEqual([['2024-01-02']]);
  });

  test('parses a datetime with the datetime format', () => {
    const data = [['02/01/2024 03:04:05']];
    parseDateFromData(data, 0, 'dt', 'datetime', {
      date_format: '%d/%m/%Y',
      datetime_format: '%d/%m/%Y %H:%M:%S',
    });
    expect(data).toEqual([['2024-01-02 03:04:05']]);
  });

  test('a datetime falls back to the date format', () => {
    const data = [['02/01/2024']];
    parseDateFromData(data, 0, 'dt', 'datetime', { date_format: '%d/%m/%Y' });
    expect(data).toEqual([['2024-01-02']]);
  });

  test('date objects are skipped', () => {
    const data = [[{ year: 2024, month: 1, day: 2 }]];
    parseDateFromData(data, 0, 'date', 'date', {});
    expect(data[0][0]).toEqual({ year: 2024, month: 1, day: 2 });
  });

  test('an invalid date raises with the line number', () => {
    expect(() => parseDateFromData([['nope']], 0, 'date', 'date', {})).toThrow(
      "Column date contains incorrect values. Error in line 1: time data 'nope' does not match format '%Y-%m-%d'",
    );
  });
});

describe('stringifyDateLikeObjects (base_import.py:1520-1529)', () => {
  const dt = { year: 2024, month: 1, day: 2, hour: 3, minute: 4, second: 5, microsecond: 0 };

  test('formats datetimes and dates with the options or server defaults', () => {
    expect(stringifyDateLikeObjects(dt, {})).toBe('2024-01-02 03:04:05');
    expect(stringifyDateLikeObjects({ year: 2024, month: 1, day: 2 }, {})).toBe('2024-01-02');
    expect(stringifyDateLikeObjects(dt, { datetime_format: '%d/%m/%Y %H:%M' })).toBe(
      '02/01/2024 03:04',
    );
    expect(
      stringifyDateLikeObjects({ year: 2024, month: 1, day: 2 }, { date_format: '%d/%m/%Y' }),
    ).toBe('02/01/2024');
  });

  test('other values pass through and trim only strips strings', () => {
    expect(stringifyDateLikeObjects('  abc  ', {}, true)).toBe('abc');
    expect(stringifyDateLikeObjects(12, {}, true)).toBe(12);
  });
});
