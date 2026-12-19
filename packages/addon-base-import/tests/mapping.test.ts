import { describe, expect, test } from 'bun:test';

import type { ImportField } from '../index';
import {
  deduplicateMappingSuggestions,
  filterFieldsByTypes,
  getMappingSuggestion,
  getMappingSuggestions,
} from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:356-374 and 833-1079.

function field(overrides: Partial<ImportField> & { name: string }): ImportField {
  return {
    id: overrides.name,
    string: overrides.name,
    required: false,
    fields: [],
    type: 'char',
    modelName: 'res.partner',
    translate: false,
    ...overrides,
  };
}

const TREE: ImportField[] = [
  field({ name: 'name', string: 'Name', type: 'char' }),
  field({ name: 'count', string: 'Count', type: 'integer' }),
  field({
    name: 'partner_id',
    string: 'Partner',
    type: 'many2one',
    comodelName: 'res.partner',
    fields: [
      field({ name: 'name', string: 'Name', type: 'char', modelName: 'res.partner' }),
      field({ name: 'id', string: 'External ID', type: 'id', modelName: 'res.partner' }),
    ],
  }),
];

describe('filterFieldsByTypes (base_import.py:356-374)', () => {
  test('keeps leaves whose type matches and filters subfields of relational fields', () => {
    const filtered = filterFieldsByTypes(TREE, ['char']);
    expect(filtered.map((item) => item.name)).toEqual(['name', 'partner_id']);
    expect(filtered[1].fields.map((item) => item.name)).toEqual(['name']);
  });

  test('a relational field is kept even when its own type does not match', () => {
    const filtered = filterFieldsByTypes(TREE, ['integer']);
    expect(filtered.map((item) => item.name)).toEqual(['count', 'partner_id']);
    expect(filtered[1].fields).toEqual([]);
  });

  test('does not mutate the input tree', () => {
    filterFieldsByTypes(TREE, ['char']);
    expect(TREE[2].fields.map((item) => item.name)).toEqual(['name', 'id']);
  });
});

describe('getMappingSuggestion (base_import.py:833-982)', () => {
  test('a saved mapping wins, with distance -1, and is split on /', () => {
    expect(getMappingSuggestion('FOO', TREE, [], { foo: 'partner_id/name' })).toEqual({
      fieldPath: ['partner_id', 'name'],
      distance: -1,
    });
  });

  test('an exact technical name match has distance 0', () => {
    expect(getMappingSuggestion('name', TREE, [])).toEqual({ fieldPath: ['name'], distance: 0 });
    expect(getMappingSuggestion('NaMe', TREE, [])).toEqual({ fieldPath: ['name'], distance: 0 });
  });

  test('an exact label match has distance 0', () => {
    expect(getMappingSuggestion('COuNt', TREE, [])).toEqual({ fieldPath: ['count'], distance: 0 });
  });

  test('an exact English label match has distance 0', () => {
    const lookup = () => ({ count: 'Number of Records' });
    expect(getMappingSuggestion('number of records', TREE, [], {}, lookup)).toEqual({
      fieldPath: ['count'],
      distance: 0,
    });
  });

  test('a close header is matched fuzzily within the type filter', () => {
    const suggestion = getMappingSuggestion('nam', TREE, ['char']);
    expect(suggestion?.fieldPath).toEqual(['name']);
    expect(suggestion?.distance).toBeCloseTo(0.142857, 5);
  });

  test('a fuzzy match on the wrong type is filtered out', () => {
    expect(getMappingSuggestion('nam', TREE, ['integer'])).toBeNull();
  });

  test('a distant header has no suggestion', () => {
    expect(getMappingSuggestion('zzzz', TREE, [])).toBeNull();
  });

  test('an empty fields tree has no suggestion', () => {
    expect(getMappingSuggestion('name', [], [])).toBeNull();
  });

  test('a relational path dives into the subfields, without distance', () => {
    expect(getMappingSuggestion('partner_id/name', TREE, [])).toEqual({
      fieldPath: ['partner_id', 'name'],
    });
    expect(getMappingSuggestion('partner_id / nam', TREE, ['char'])).toEqual({
      fieldPath: ['partner_id', 'name'],
    });
  });

  test('a relational path with an unknown segment has no suggestion', () => {
    expect(getMappingSuggestion('partner_id/nope', TREE, [])).toBeNull();
    expect(getMappingSuggestion('unknown/name', TREE, [])).toBeNull();
  });
});

describe('deduplicateMappingSuggestions (base_import.py:1046-1079)', () => {
  test('keeps the closest suggestion per field', () => {
    const suggestions = [
      { fieldPath: ['name'], distance: 0.1 },
      { fieldPath: ['name'], distance: 0.05 },
      null,
    ];
    expect(deduplicateMappingSuggestions(suggestions)).toEqual([
      null,
      { fieldPath: ['name'], distance: 0.05 },
      null,
    ]);
  });

  test('equal distances keep the first column', () => {
    const suggestions = [
      { fieldPath: ['name'], distance: 0.1 },
      { fieldPath: ['name'], distance: 0.1 },
    ];
    expect(deduplicateMappingSuggestions(suggestions)).toEqual([
      { fieldPath: ['name'], distance: 0.1 },
      null,
    ]);
  });

  test('hierarchy mappings and empty suggestions are always kept', () => {
    const suggestions = [
      { fieldPath: ['partner_id', 'name'] },
      { fieldPath: ['name'], distance: 0 },
    ];
    expect(deduplicateMappingSuggestions(suggestions)).toEqual(suggestions);
  });
});

describe('getMappingSuggestions (base_import.py:993-1044)', () => {
  test('one suggestion per header, deduplicated', () => {
    const headers = ['name', 'Name', 'zzzz'];
    const suggestions = getMappingSuggestions(headers, [[], [], []], TREE);
    expect(suggestions).toEqual([{ fieldPath: ['name'], distance: 0 }, null, null]);
  });

  test('saved mappings are used for every column', () => {
    const headers = ['col a', 'col b'];
    const suggestions = getMappingSuggestions(headers, [[], []], TREE, {
      'col a': 'count',
      'col b': 'partner_id',
    });
    expect(suggestions).toEqual([
      { fieldPath: ['count'], distance: -1 },
      { fieldPath: ['partner_id'], distance: -1 },
    ]);
  });
});
