import { describe, expect, test } from 'bun:test';

import { createLocaleCompare, search, simplifyString, stringMatch } from '../index';
import type { DocIndexModelEntry } from '../index';

// Odoo 20 source: addons/api_doc/static/src/utils/doc_model_search.js
// simplifyString :3-10, stringMatch :12-18, search :20-90. The Odoo JS test
// (static/tests/api_doc.test.js) exercises the sidebar, not the search util,
// so these cases are derived from the source.

describe('simplifyString', () => {
  test('trims, lowercases and keeps only ASCII letters and digits', () => {
    expect(simplifyString('  Res.Partner  ')).toBe('respartner');
    expect(simplifyString('a-b_c d')).toBe('abcd');
  });

  test('accents are dropped by the ASCII-only pattern', () => {
    expect(simplifyString('Élise')).toBe('lise');
  });

  test('nullish input is the empty string, an empty string stays one', () => {
    expect(simplifyString(null)).toBe('');
    expect(simplifyString(undefined)).toBe('');
    expect(simplifyString('')).toBe('');
  });
});

describe('stringMatch', () => {
  test('the ratio divides the query length by the raw string length', () => {
    // simplified "res.partner" is "respartner", which contains "res"
    expect(stringMatch('res', 'res.partner')).toBeCloseTo(3 / 11);
  });

  test('no match scores zero', () => {
    expect(stringMatch('zzz', 'res.partner')).toBe(0);
  });
});

describe('createLocaleCompare', () => {
  const compare = createLocaleCompare();

  test('sorts numbers by value', () => {
    expect(['Guest 11', 'Guest 9'].sort(compare)).toEqual(['Guest 9', 'Guest 11']);
  });

  test('sorts empty values last by default and first on request', () => {
    expect(['b', '', 'a'].sort(compare)).toEqual(['a', 'b', '']);
    expect(['b', '', 'a'].sort((a, b) => compare(a, b, { emptyLast: false }))).toEqual([
      '',
      'a',
      'b',
    ]);
  });

  test('equal strings compare to zero', () => {
    expect(compare('a', 'a')).toBe(0);
  });
});

describe('search', () => {
  const models: DocIndexModelEntry[] = [
    {
      model: 'res.partner',
      name: 'Contact',
      fields: { name: { string: 'Name' }, email: { string: 'Email' } },
      methods: ['search', 'name_get'],
    },
    {
      model: 'sale.order',
      name: 'Sales Order',
      fields: { name: { string: 'Order Reference' } },
      methods: ['search'],
    },
  ];
  const allFilters = { models: true, fields: true, methods: true };

  test('a query is simplified before matching', () => {
    const results = search(models, 'Res-Partner', { models: true });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ type: 'model', path: 'res.partner', label: 'Contact' });
  });

  test('model matches weigh ten, field and method matches five', () => {
    const results = search(models, 'name', allFilters);
    const byType = Object.groupBy(results, (result) => result.type);
    expect(byType.model).toBeUndefined();
    expect(byType.field?.map((result) => result.path)).toEqual([
      'res.partner/name',
      'sale.order/name',
    ]);
    expect(byType.method?.map((result) => result.path)).toEqual(['res.partner/name_get']);
  });

  test('results are ordered by priority then label', () => {
    const results = search(models, 'search', allFilters);
    expect(results.map((result) => result.path)).toEqual([
      'res.partner/search',
      'sale.order/search',
    ]);
  });

  test('filters turn categories off', () => {
    expect(search(models, 'name', { models: false, fields: false, methods: true })).toHaveLength(1);
    expect(search(models, 'name', { models: false, fields: false, methods: false })).toHaveLength(
      0,
    );
  });

  test('no match is an empty result', () => {
    expect(search(models, 'zzz', allFilters)).toEqual([]);
  });
});
