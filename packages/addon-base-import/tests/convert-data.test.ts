import { describe, expect, test } from 'bun:test';

import { convertImportData, ImportValidationError } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1224-1304.

describe('convertImportData', () => {
  test('drops false columns and keeps duplicate fields for concatenation', () => {
    const { data, importFields } = convertImportData(
      ['desc', false, 'desc', 'count'],
      [['a', 'ignored', 'b', '1']],
    );
    expect(importFields).toEqual(['desc', 'desc', 'count']);
    expect(data).toEqual([['a', 'b', '1']]);
  });

  test('merges translated columns into one dict per language', () => {
    const { data, importFields } = convertImportData(
      ['name', 'name@fr', 'name@en_US'],
      [['a', 'b', 'c']],
      {},
      'en_US',
    );
    expect(importFields).toEqual(['name']);
    expect(data).toEqual([[{ en_US: ['a', 'c'], fr: ['b'] }]]);
  });

  test('the bare column uses the environment language', () => {
    const { data } = convertImportData(['name', 'name@fr'], [['a', 'b']], {}, 'nl_BE');
    expect(data).toEqual([[{ nl_BE: ['a'], fr: ['b'] }]]);
  });

  test('falls back to en_US without an environment language', () => {
    const { data } = convertImportData(['name', 'name@fr'], [['a', 'b']]);
    expect(data).toEqual([[{ en_US: ['a'], fr: ['b'] }]]);
  });

  test('drops rows without any mapped value', () => {
    const { data } = convertImportData(
      ['name', false],
      [
        ['', 'x'],
        ['a', ''],
        ['b', 'y'],
      ],
    );
    expect(data).toEqual([['a'], ['b']]);
  });

  test('skips the header row when requested', () => {
    const { data } = convertImportData(['name'], [['Header'], ['a']], { has_headers: true });
    expect(data).toEqual([['a']]);
  });

  test('skip is applied after empty rows are dropped', () => {
    const { data } = convertImportData(['name'], [[''], ['a'], ['b']], { skip: 1 });
    expect(data).toEqual([['b']]);
  });

  test('no mapped field is an error', () => {
    expect(() => convertImportData([false, false], [['a', 'b']])).toThrow(
      'You must configure at least one field to import',
    );
    try {
      convertImportData([false], [['a']]);
    } catch (error) {
      expect(error).toBeInstanceOf(ImportValidationError);
    }
  });

  test('a first row wider than the mapping is an error', () => {
    expect(() => convertImportData(['name'], [['a', 'b']])).toThrow(
      'all rows should be of the same size, but the title row has 1 entries while the first row has 2.',
    );
  });
});
