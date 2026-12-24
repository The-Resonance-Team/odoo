import { describe, expect, test } from 'bun:test';

import {
  DATE_NOW,
  FIELDS_DEFAULT,
  getCreateDict,
  getCrudMethodsExamples,
  getFieldDefaultValue,
  getParameterDefaultValue,
} from '../index';

// Odoo 20 source: addons/api_doc/static/src/utils/doc_model_utils.js
// FIELDS_DEFAULT :1-27, getFieldDefaultValue :29-36, getCreateDict :38-47,
// getCrudMethodsExamples :49-131, getParameterDefaultValue :133-158.

const now = new Date('2026-01-02T03:04:05.000Z');

describe('getFieldDefaultValue', () => {
  test('uses the first matching type', () => {
    expect(getFieldDefaultValue({ type: 'integer' })).toBe(0);
    expect(getFieldDefaultValue({ type: 'char' })).toBe('');
    expect(getFieldDefaultValue({ type: 'boolean' })).toBe(false);
    expect(getFieldDefaultValue({ type: 'binary' })).toBeNull();
    expect(getFieldDefaultValue({ type: 'one2many' })).toBe('[]');
  });

  test('an unlisted type has no default', () => {
    expect(getFieldDefaultValue({ type: 'json' })).toBeNull();
  });

  test('date and datetime use the injected clock (intentional difference)', () => {
    expect(getFieldDefaultValue({ type: 'date' }, now)).toBe('2026-01-02T03:04:05.000Z');
    expect(getFieldDefaultValue({ type: 'datetime' }, now)).toBe('2026-01-02T03:04:05.000Z');
    const dateEntry = FIELDS_DEFAULT.find((entry) => entry.types.includes('date'));
    expect(dateEntry?.value).toBe(DATE_NOW);
  });
});

describe('getCreateDict', () => {
  test('only required fields get a default', () => {
    expect(
      getCreateDict(
        {
          fields: {
            name: { type: 'char', required: true },
            note: { type: 'char', required: false },
            count: { type: 'integer', required: true },
          },
        },
        now,
      ),
    ).toEqual({ name: '', count: 0 });
  });
});

describe('getCrudMethodsExamples', () => {
  const examples = getCrudMethodsExamples(
    { fields: { name: { type: 'char', required: true } } },
    now,
  );

  test('create carries the required-field dictionary', () => {
    expect(examples.create).toEqual({
      responseCode: 'true',
      request: { vals_list: [{ name: '' }] },
    });
  });

  test('search_read keeps Odoo responseCode "10"', () => {
    expect(examples.search_read).toEqual({
      responseCode: '10',
      request: {
        domain: [['display_name', 'ilike', 'a%']],
        fields: ['display_name'],
        limit: 20,
      },
    });
  });

  test('read_group keeps its name', () => {
    expect(examples.read_group.name).toBe('read_group');
    expect(examples.read_group.request.groupby).toBe('write_date');
  });

  test('the CRUD set is complete', () => {
    expect(Object.keys(examples).sort()).toEqual(
      [
        'create',
        'name_search',
        'read',
        'read_group',
        'search',
        'search_count',
        'search_read',
        'unlink',
        'write',
      ].sort(),
    );
  });
});

describe('getParameterDefaultValue', () => {
  test('an explicit default wins, even null', () => {
    expect(getParameterDefaultValue('a', { default: null })).toBeNull();
    expect(getParameterDefaultValue('a', { default: 3 })).toBe(3);
  });

  test('type-based defaults', () => {
    expect(getParameterDefaultValue('a', { type: 'DomainType' })).toEqual([
      ['display_name', 'ilike', 'a%'],
    ]);
    expect(getParameterDefaultValue('a', { type: 'str' })).toBe('');
    expect(getParameterDefaultValue('a', { type: 'int' })).toBe(0);
    expect(getParameterDefaultValue('a', { type: 'bool' })).toBe(false);
  });

  test('args and collection annotations get a list', () => {
    expect(getParameterDefaultValue('args', {})).toEqual([]);
    expect(getParameterDefaultValue('a', { annotation: 'list[int]' })).toEqual([]);
  });

  test('mapping annotations get an object', () => {
    expect(getParameterDefaultValue('a', { annotation: 'dict[str, int]' })).toEqual({});
    expect(getParameterDefaultValue('a', { annotation: 'ValuesType' })).toEqual({});
  });

  test('otherwise an empty string', () => {
    expect(getParameterDefaultValue('a', {})).toBe('');
    expect(getParameterDefaultValue('a', { annotation: 'int' })).toBe('');
  });
});
