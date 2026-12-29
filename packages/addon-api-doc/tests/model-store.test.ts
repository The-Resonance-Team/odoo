import { describe, expect, test } from 'bun:test';

import { groupModelsByAddon, sortDocIndexModels, tryParseJSON } from '../index';

// Odoo 20 source: addons/api_doc/static/src/doc_model_store.js
// tryParseJSON :5-12, loadModels addon grouping :96-123.

describe('tryParseJSON', () => {
  test('objects and arrays survive', () => {
    expect(tryParseJSON('{"a": 1}')).toEqual({ a: 1 });
    expect(tryParseJSON('[1, 2]')).toEqual([1, 2]);
  });

  test('scalars, null and invalid JSON are null', () => {
    expect(tryParseJSON('1')).toBeNull();
    expect(tryParseJSON('null')).toBeNull();
    expect(tryParseJSON('"a"')).toBeNull();
    expect(tryParseJSON('not json')).toBeNull();
  });
});

describe('groupModelsByAddon', () => {
  const model = (name: string) => ({ model: name });

  test('groups by the first segment and folds small groups into other', () => {
    const groups = groupModelsByAddon([
      model('sale.order'),
      model('sale.order.line'),
      model('sale.partner'),
      model('sale.extra'),
      model('crm.lead'),
      model('crm.team'),
    ]);
    expect(groups.map((group) => group.name)).toEqual(['sale', 'other']);
    expect(groups[0].models.map((entry) => entry.model)).toEqual([
      'sale.order',
      'sale.order.line',
      'sale.partner',
      'sale.extra',
    ]);
    expect(groups[1].models.map((entry) => entry.model)).toEqual(['crm.lead', 'crm.team']);
  });

  test('other always exists, even with no model', () => {
    expect(groupModelsByAddon([])).toEqual([{ name: 'other', models: [] }]);
  });

  test('a group of exactly three models is folded, four is kept', () => {
    const groups = groupModelsByAddon([
      model('a.one'),
      model('a.two'),
      model('a.three'),
      model('b.one'),
      model('b.two'),
      model('b.three'),
      model('b.four'),
    ]);
    expect(groups.map((group) => group.name)).toEqual(['b', 'other']);
    expect(groups[1].models).toHaveLength(3);
  });
});

describe('sortDocIndexModels', () => {
  test('sorts by technical name with numeric collation', () => {
    const models = [{ model: 'Guest 11' }, { model: 'Guest 9' }, { model: 'a.model' }];
    expect(sortDocIndexModels(models).map((entry) => entry.model)).toEqual([
      'a.model',
      'Guest 9',
      'Guest 11',
    ]);
  });

  test('does not mutate the input', () => {
    const models = [{ model: 'b' }, { model: 'a' }];
    sortDocIndexModels(models);
    expect(models.map((entry) => entry.model)).toEqual(['b', 'a']);
  });
});
