import { describe, expect, test } from 'bun:test';

import type { ModelFieldInfo } from '../index';
import { handleMultiMapping } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1664-1756.

const MODELS: Record<string, Record<string, ModelFieldInfo>> = {
  'res.partner': {
    name: { type: 'char', translate: true },
    description: { type: 'text' },
    html_note: { type: 'html' },
    category_ids: { type: 'many2many' },
    count: { type: 'integer' },
    partner_id: { type: 'many2one', relation: 'res.partner' },
    properties: { type: 'properties' },
  },
};

const lookup = (model: string) => MODELS[model] ?? {};

describe('handleMultiMapping (base_import.py:1664-1756)', () => {
  test('text columns are joined with a newline', () => {
    const result = handleMultiMapping(
      ['description', 'count', 'description'],
      [['a', '1', 'b']],
      'res.partner',
      lookup,
    );
    expect(result.importFields).toEqual(['description', 'count']);
    expect(result.mergedData).toEqual([['a\nb', '1']]);
  });

  test('char columns are joined with a space', () => {
    const result = handleMultiMapping(['name', 'name'], [['a', 'b']], 'res.partner', lookup);
    expect(result.mergedData).toEqual([['a b']]);
  });

  test('html columns are joined with <br>', () => {
    const result = handleMultiMapping(
      ['html_note', 'html_note'],
      [['a', 'b']],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([['a<br>b']]);
  });

  test('many2many columns are joined with a comma', () => {
    const result = handleMultiMapping(
      ['category_ids', 'category_ids'],
      [['1', '2']],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([['1,2']]);
  });

  test('empty values are not joined', () => {
    const result = handleMultiMapping(
      ['description', 'description'],
      [
        ['a', ''],
        ['', 'b'],
      ],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([['a'], ['b']]);
  });

  test('translated dicts are merged per language', () => {
    const result = handleMultiMapping(
      ['name'],
      [[{ en_US: ['a'], fr: ['b'] }]],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([[{ en_US: 'a', fr: 'b' }]]);
  });

  test('a single environment language is unwrapped', () => {
    const result = handleMultiMapping(['name'], [[{ en_US: ['a'] }]], 'res.partner', lookup, {
      envLang: 'en_US',
    });
    expect(result.mergedData).toEqual([['a']]);
    const other = handleMultiMapping(['name'], [[{ fr: ['a'] }]], 'res.partner', lookup, {
      envLang: 'en_US',
    });
    expect(other.mergedData).toEqual([[{ fr: 'a' }]]);
  });

  test('a relation path merges at the deepest field', () => {
    const result = handleMultiMapping(
      ['partner_id/description', 'partner_id/description'],
      [['a', 'b']],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([['a\nb']]);
  });

  test('properties values are stringified', () => {
    const result = handleMultiMapping(
      ['properties'],
      [[{ year: 2024, month: 1, day: 2 }]],
      'res.partner',
      lookup,
    );
    expect(result.mergedData).toEqual([['2024-01-02']]);
  });

  test('an unknown target field keeps the first value', () => {
    const result = handleMultiMapping(['unknown', 'unknown'], [['a', 'b']], 'res.partner', lookup);
    expect(result.mergedData).toEqual([['a']]);
  });

  test('char values are trimmed when the field asks for it', () => {
    MODELS['res.partner'].trimmed = { type: 'char', trim: true };
    const result = handleMultiMapping(['trimmed'], [['  a  ']], 'res.partner', lookup);
    expect(result.mergedData).toEqual([['a']]);
    delete MODELS['res.partner'].trimmed;
  });
});
