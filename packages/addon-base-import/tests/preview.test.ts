import { describe, expect, test } from 'bun:test';

import type { ImportField } from '../index';
import { planPreview, splitHeader } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1081-1223.

function field(name: string, overrides: Partial<ImportField> = {}): ImportField {
  return {
    id: name,
    name,
    string: name,
    required: false,
    fields: [],
    type: 'char',
    modelName: 'res.partner',
    translate: false,
    ...overrides,
  };
}

const TREE: ImportField[] = [
  field('name', { string: 'Name' }),
  field('count', { string: 'Count', type: 'integer' }),
  field('partner_id', {
    string: 'Partner',
    type: 'many2one',
    fields: [field('name', { string: 'Name' })],
  }),
];

describe('splitHeader (base_import.py:1133-1141)', () => {
  test('splits on the first @ only', () => {
    expect(splitHeader('name')).toEqual(['name', null]);
    expect(splitHeader('name@fr')).toEqual(['name', 'fr']);
    expect(splitHeader('email@example.com')).toEqual(['email', 'example.com']);
  });
});

describe('planPreview (base_import.py:1081-1223)', () => {
  test('splits headers, extracts types and matches fields', () => {
    const result = planPreview(
      {
        dataRows: [
          ['name@fr', 'count'],
          ['a', '1'],
        ],
        options: { has_headers: true },
      },
      { fieldsTree: TREE },
    );
    expect('error' in result).toBe(false);
    if ('error' in result) return;
    expect(result.headers).toEqual(['name@fr', 'count']);
    expect(result.languages).toEqual(['fr', null]);
    expect(result.matches).toEqual({ 0: ['name'], 1: ['count'] });
    expect(result.headerTypes).toEqual([
      ['text', 'char', 'binary', 'selection', 'html', 'tags'],
      ['integer', 'float', 'monetary', 'boolean'],
    ]);
    expect(result.preview).toEqual([['a'], ['1']]);
    expect(result.advancedMode).toBe(false);
    expect(result.numRows).toBe(2);
  });

  test('without headers nothing is matched', () => {
    const result = planPreview(
      { dataRows: [['a', '1']], options: { has_headers: false } },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.headers).toBe(false);
    expect(result.languages).toBe(false);
    expect(result.headerTypes).toBe(false);
    expect(result.matches).toBe(false);
  });

  test('keep_matches keeps the user mapping and reads advanced', () => {
    const result = planPreview(
      {
        dataRows: [
          ['Partner', 'ignored'],
          ['a', 'b'],
        ],
        options: {
          has_headers: true,
          keep_matches: true,
          advanced: true,
          fields: ['partner_id/name', false],
        },
      },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.matches).toEqual({ 0: ['partner_id', 'name'] });
    expect(result.advancedMode).toBe(true);
  });

  test('a relational header activates the advanced mode', () => {
    const result = planPreview(
      { dataRows: [['partner_id/name'], ['a']], options: { has_headers: true } },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.advancedMode).toBe(true);
  });

  test('a duplicated translation header is re-paired with its base match', () => {
    const result = planPreview(
      {
        dataRows: [
          ['name', 'name@fr'],
          ['a', 'b'],
        ],
        options: { has_headers: true },
      },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    // Both columns match 'name'; deduplication keeps the first, then the
    // translation header gets the same mapping back.
    expect(result.matches).toEqual({ 0: ['name'], 1: ['name'] });
  });

  test('saved mappings are used', () => {
    const result = planPreview(
      { dataRows: [['col'], ['a']], options: { has_headers: true } },
      { fieldsTree: TREE, savedMappings: { col: 'count' } },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.matches).toEqual({ 0: ['count'] });
  });

  test('column examples truncate strings and format date objects', () => {
    const long = 'x'.repeat(60);
    const result = planPreview(
      {
        dataRows: [
          ['text', 'date', 'datetime'],
          [
            long,
            { year: 2024, month: 1, day: 2 },
            { year: 2024, month: 1, day: 2, hour: 3, minute: 4, second: 5, microsecond: 0 },
          ],
          [
            '',
            { year: 2024, month: 1, day: 3 },
            { year: 2024, month: 1, day: 2, hour: 6, minute: 7, second: 8, microsecond: 0 },
          ],
        ],
        options: {
          has_headers: true,
          date_format: '%d/%m/%Y',
          datetime_format: '%d/%m/%Y %H:%M:%S',
        },
      },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.preview[0]).toEqual([long.slice(0, 50) + '...']);
    expect(result.preview[1]).toEqual(['02/01/2024', '03/01/2024']);
    expect(result.preview[2]).toEqual(['02/01/2024 03:04:05', '02/01/2024 06:07:08']);
  });

  test('at most five examples per column and a blank fallback', () => {
    const rows = [['h1', 'h2']];
    for (let index = 1; index <= 7; index += 1) rows.push([String(index), '']);
    const result = planPreview(
      { dataRows: rows, options: { has_headers: true } },
      { fieldsTree: TREE },
    );
    if ('error' in result) throw new Error(result.error);
    expect(result.preview[0]).toEqual(['1', '2', '3', '4', '5']);
    expect(result.preview[1]).toEqual(['']);
  });

  test('batch is decided from the limit and the remaining rows', () => {
    const rows = [['h'], ...Array.from({ length: 25 }, (_, index) => [String(index)])];
    const withMore = planPreview(
      { dataRows: rows, options: { has_headers: true, limit: 20 } },
      { fieldsTree: TREE },
    );
    if ('error' in withMore) throw new Error(withMore.error);
    expect(withMore.batch).toBe(true);

    const fewer = planPreview(
      { dataRows: rows.slice(0, 12), options: { has_headers: true, limit: 20 } },
      { fieldsTree: TREE },
    );
    if ('error' in fewer) throw new Error(fewer.error);
    expect(fewer.batch).toBe(true); // 11 remaining rows after the 10-row preview

    const short = planPreview(
      { dataRows: rows.slice(0, 8), options: { has_headers: true, limit: 20 } },
      { fieldsTree: TREE },
    );
    if ('error' in short) throw new Error(short.error);
    expect(short.batch).toBe(false);

    const countOverLimit = planPreview(
      { dataRows: rows.slice(0, 8), options: { has_headers: true, limit: 5 }, count: 10 },
      { fieldsTree: TREE },
    );
    if ('error' in countOverLimit) throw new Error(countOverLimit.error);
    expect(countOverLimit.batch).toBe(true); // preview has 7 data rows > 5
  });

  test('an empty file is an error', () => {
    const result = planPreview({ dataRows: [], options: {} }, { fieldsTree: TREE });
    expect(result).toEqual({ error: 'Import file has no content or is corrupt', preview: null });
  });
});
