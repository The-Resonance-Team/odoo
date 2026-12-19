import { describe, expect, test } from 'bun:test';

import type { ImportOptions } from '../index';
import { extractHeadersTypes, extractHeaderTypes } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:677-831.

describe('extractHeaderTypes (base_import.py:677-767)', () => {
  test('all empty values can be any field', () => {
    expect(extractHeaderTypes(['', '  '], {})).toEqual(['all']);
  });

  test('__export__ values are external ids', () => {
    expect(
      extractHeaderTypes(['__export__.res_partner_1', '__export__.res_partner_2'], {}),
    ).toEqual(['id', 'many2many', 'many2one', 'one2many']);
  });

  test('integers suggest id, float and monetary', () => {
    expect(extractHeaderTypes(['1', '2', '34'], {})).toEqual(['integer', 'float', 'monetary']);
  });

  test('only 0 and 1 also suggest boolean', () => {
    expect(extractHeaderTypes(['0', '1', ''], {})).toEqual([
      'integer',
      'float',
      'monetary',
      'boolean',
    ]);
  });

  test('true/false values suggest boolean', () => {
    expect(extractHeaderTypes(['True', 'false', 'T', 'f'], {})).toEqual(['boolean']);
  });

  test('numbers infer the separators into the options', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes(['1.234,56'], options)).toEqual(['float', 'monetary']);
    expect(options).toEqual({ float_thousand_separator: '.', float_decimal_separator: ',' });

    const other = {};
    expect(extractHeaderTypes(['1,234.56'], other)).toEqual(['float', 'monetary']);
    expect(other).toEqual({ float_thousand_separator: ',', float_decimal_separator: '.' });
  });

  test('one decimal dot sets a default thousand comma', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes(['12.34'], options)).toEqual(['float', 'monetary']);
    expect(options).toEqual({ float_thousand_separator: ',', float_decimal_separator: '.' });
  });

  test('given separators are used for parsing', () => {
    const options = { float_thousand_separator: ' ', float_decimal_separator: ',' };
    expect(extractHeaderTypes(['1234,5'], options)).toEqual(['float', 'monetary']);
    const dotted = { float_thousand_separator: ' ', float_decimal_separator: '.' };
    expect(extractHeaderTypes(['1.234.567'], dotted)).toEqual([
      'text',
      'char',
      'binary',
      'selection',
      'html',
      'tags',
    ]);
  });

  test('a known currency symbol is ignored for the number detection', () => {
    const deps = { isKnownCurrency: (symbol: string) => symbol === '$' };
    expect(extractHeaderTypes(['$ 12.34'], {}, deps)).toEqual(['float', 'monetary']);
    expect(extractHeaderTypes(['$ 12.34'], {})).toEqual([
      'text',
      'char',
      'binary',
      'selection',
      'html',
      'tags',
    ]);
  });

  test('dates suggest date and datetime and store the format', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes(['2024-01-02', '2024-12-31'], options)).toEqual(['date', 'datetime']);
    expect(options.date_format).toBe('%Y-%m-%d');
  });

  test('datetimes suggest datetime and store the format', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes(['2024-01-02 13:45:10'], options)).toEqual(['datetime']);
    expect(options.datetime_format).toBe('%Y-%m-%d %H:%M:%S');
  });

  test('a user date format is tried before the defaults', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes(['02/01/2024'], options, { userDateFormat: '%d/%m/%Y' })).toEqual([
      'date',
      'datetime',
    ]);
    expect(options.date_format).toBe('%d/%m/%Y');
  });

  test('text values suggest only text based fields', () => {
    expect(extractHeaderTypes(['hello', 'world'], {})).toEqual([
      'text',
      'char',
      'binary',
      'selection',
      'html',
      'tags',
    ]);
    expect(extractHeaderTypes(['13:45'], {})).toEqual([
      'text',
      'char',
      'binary',
      'selection',
      'html',
      'tags',
    ]);
  });

  test('date objects skip the string heuristics', () => {
    const options: ImportOptions = {};
    expect(extractHeaderTypes([{ year: 2024, month: 1, day: 2 }], options)).toEqual([
      'date',
      'datetime',
    ]);
  });
});

describe('extractHeadersTypes (base_import.py:801-831)', () => {
  test('returns the types of every column and caches repeated headers', () => {
    const options: ImportOptions = {};
    const preview = [
      ['a', '1', ''],
      ['b', '2', ''],
    ];
    const types = extractHeadersTypes(['name', 'count', 'name'], preview, options);
    expect(types).toHaveLength(3);
    expect(types[0]).toEqual(['text', 'char', 'binary', 'selection', 'html', 'tags']);
    expect(types[1]).toEqual(['integer', 'float', 'monetary']);
    expect(types[2]).toEqual(types[0]);
  });
});
