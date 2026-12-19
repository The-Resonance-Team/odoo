import { describe, expect, test } from 'bun:test';

import type { CsvReadOptions } from '../index';
import {
  filterCsvRows,
  guessCsvSeparator,
  ImportValidationError,
  parseCsvRows,
  readCsv,
  validateQuoting,
} from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:609-674 (pure part).

describe('parseCsvRows', () => {
  test('parses simple rows', () => {
    expect(parseCsvRows('a,b\n1,2\n', ',', '"')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  test('handles quoted delimiters, escaped quotes and newlines', () => {
    expect(parseCsvRows('"a,b",c', ',', '"')).toEqual([['a,b', 'c']]);
    expect(parseCsvRows('"a""b",c', ',', '"')).toEqual([['a"b', 'c']]);
    expect(parseCsvRows('"a\nb",c\n1,2', ',', '"')).toEqual([
      ['a\nb', 'c'],
      ['1', '2'],
    ]);
  });

  test('a quote in the middle of a field is literal', () => {
    expect(parseCsvRows('a"b,c', ',', '"')).toEqual([['a"b', 'c']]);
  });

  test('normalizes CRLF and CR line endings', () => {
    expect(parseCsvRows('a,b\r\n1,2\r3,4', ',', '"')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  test('blank lines are empty rows', () => {
    expect(parseCsvRows('a\n\nb\n', ',', '"')).toEqual([['a'], [], ['b']]);
  });

  test('an invalid delimiter or quotechar fails like Python', () => {
    expect(() => parseCsvRows('a', '', '"')).toThrow('1-character');
    expect(() => parseCsvRows('a', ',', '')).toThrow('quotechar');
  });
});

describe('guessCsvSeparator (base_import.py:640-658)', () => {
  test('detects the usual separators', () => {
    expect(guessCsvSeparator('a,b\n1,2', '"')).toBe(',');
    expect(guessCsvSeparator('a;b\n1;2', '"')).toBe(';');
    expect(guessCsvSeparator('a\tb\n1\t2', '"')).toBe('\t');
    expect(guessCsvSeparator('a b\n1 2', '"')).toBe(' ');
    expect(guessCsvSeparator('a|b\n1|2', '"')).toBe('|');
  });

  test('single column files keep the comma default', () => {
    expect(guessCsvSeparator('a\nb', '"')).toBe(',');
  });

  test('inconsistent widths are rejected for a candidate', () => {
    // A comma splits the first row in 1 but the second in 2: the semicolon
    // splits both rows in 2.
    expect(guessCsvSeparator('a;b\n1,2;3', '"')).toBe(';');
  });

  test('a blank line in the middle breaks every multi-column candidate', () => {
    // Python csv.reader yields an empty row for a blank line, whose width 0
    // differs from the other rows: no candidate is consistent, comma stays.
    expect(guessCsvSeparator('a;b\n\n1;2', '"')).toBe(',');
  });
});

describe('validateQuoting (base_import.py:660-661)', () => {
  test('one character is accepted', () => {
    expect(() => validateQuoting('"')).not.toThrow();
    expect(() => validateQuoting("'")).not.toThrow();
  });

  test('an empty or longer quoting raises', () => {
    expect(() => validateQuoting('')).toThrow('Text Delimiter should be a single character');
    expect(() => validateQuoting('""')).toThrow('Text Delimiter should be a single character');
    try {
      validateQuoting('ab');
    } catch (error) {
      expect(error).toBeInstanceOf(ImportValidationError);
    }
  });
});

describe('filterCsvRows (base_import.py:663-671)', () => {
  test('drops rows whose cells are all blank', () => {
    expect(
      filterCsvRows([
        ['a', ''],
        ['', ' '],
        ['', 'b'],
      ]),
    ).toEqual([
      ['a', ''],
      ['', 'b'],
    ]);
  });
});

describe('readCsv (base_import.py:609-674)', () => {
  test('guesses and stores the separator and returns the filtered rows', () => {
    const options: CsvReadOptions = { quoting: '"' };
    const result = readCsv('a;b\n1;2\n', options);
    expect(options.separator).toBe(';');
    expect(result.fileLength).toBe(2);
    expect(result.rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  test('a given separator is kept', () => {
    const options: CsvReadOptions = { separator: ',', quoting: '"' };
    readCsv('a,b\n1,2', options);
    expect(options.separator).toBe(',');
  });
});
