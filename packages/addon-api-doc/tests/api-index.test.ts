import { describe, expect, test } from 'bun:test';

import {
  DOC_API_MAGIC_COLUMNS,
  compareFieldSortKeys,
  compareMethodSortKeys,
  docMethodDictionary,
  fieldSortKey,
  findIntroducingClass,
  isDocumentableField,
  isDocumentableModel,
  isPublicMethod,
  methodSortKey,
  parseSignature,
} from '../index';
import type { ClassInfo } from '../index';

// Odoo 20 source: addons/api_doc/controllers/api_doc.py
//   DOC_API_MAGIC_COLUMNS :323-324, sort_key_field :325-346,
//   sort_key_method :348-366, is_public_method :315-320,
//   _doc_index filters :140-166, _doc_method :244-303.
// Odoo core helpers: odoo/orm/models.py get_public_method :199-222,
// MAGIC_COLUMNS :325-326.

describe('DOC_API_MAGIC_COLUMNS', () => {
  test('is MAGIC_COLUMNS with display_name second', () => {
    expect(DOC_API_MAGIC_COLUMNS).toEqual([
      'id',
      'display_name',
      'create_uid',
      'create_date',
      'write_uid',
      'write_date',
    ]);
  });
});

describe('fieldSortKey', () => {
  const modules = ['base', 'web', 'website'];

  test('a module field sorts by module depth then name', () => {
    expect(fieldSortKey(modules, ['web'], 'name')).toEqual({ group: 2, depth: 1, name: 'name' });
  });

  test('a magic column sorts by its hardcoded index', () => {
    expect(fieldSortKey(modules, [], 'id')).toEqual({ group: 1, index: 0 });
    expect(fieldSortKey(modules, undefined, 'display_name')).toEqual({ group: 1, index: 1 });
  });

  test('a custom field sorts last by name', () => {
    expect(fieldSortKey(modules, null, 'x_studio')).toEqual({ group: 3, name: 'x_studio' });
  });

  test('an unknown non-custom field is an assertion error', () => {
    expect(() => fieldSortKey(modules, [], 'name')).toThrow();
  });

  test('a module outside the sorted list is an error', () => {
    expect(() => fieldSortKey(modules, ['mail'], 'name')).toThrow();
  });

  test('the comparator orders magic, then module, then custom', () => {
    const magic = fieldSortKey(modules, [], 'id');
    const moduleField = fieldSortKey(modules, ['base'], 'a');
    const custom = fieldSortKey(modules, [], 'x_a');
    expect([custom, moduleField, magic].sort(compareFieldSortKeys)).toEqual([
      magic,
      moduleField,
      custom,
    ]);
  });

  test('module fields compare by depth before name', () => {
    const deep = fieldSortKey(modules, ['website'], 'aaa');
    const shallow = fieldSortKey(modules, ['base'], 'zzz');
    expect([deep, shallow].sort(compareFieldSortKeys)).toEqual([shallow, deep]);
  });
});

describe('findIntroducingClass and methodSortKey', () => {
  const mro: ClassInfo[] = [
    { model: 'res.partner', module: 'website', methods: ['name_get', 'website_url'] },
    { model: 'res.partner', module: 'base', methods: ['name_get'] },
    { model: null, module: null, methods: ['search'] },
  ];

  test('the base-most class that defines the method wins', () => {
    expect(findIntroducingClass(mro, 'name_get')).toBe(mro[1]);
  });

  test('a missing method has no introducing class', () => {
    expect(findIntroducingClass(mro, 'nope')).toBeUndefined();
  });

  test('module depth is the sorted module index', () => {
    expect(methodSortKey(['base', 'web', 'website'], mro, 'website_url')).toEqual({
      depth: 2,
      name: 'website_url',
    });
  });

  test('a class without a module sorts at depth -1', () => {
    expect(methodSortKey(['base'], mro, 'search')).toEqual({ depth: -1, name: 'search' });
  });

  test('the comparator orders by depth then name', () => {
    const a = methodSortKey(['base', 'web'], mro, 'search');
    const b = methodSortKey(['base', 'web'], mro, 'name_get');
    expect([b, a].sort(compareMethodSortKeys)).toEqual([a, b]);
    expect(
      [
        { depth: 1, name: 'b' },
        { depth: 1, name: 'a' },
        { depth: 0, name: 'z' },
      ].sort(compareMethodSortKeys),
    ).toEqual([
      { depth: 0, name: 'z' },
      { depth: 1, name: 'a' },
      { depth: 1, name: 'b' },
    ]);
  });
});

describe('isPublicMethod', () => {
  const base = { name: 'search', callable: true, instanceBound: true };

  test('a plain public method is public', () => {
    expect(isPublicMethod(base)).toBe(true);
  });

  test('a deprecated method is not', () => {
    expect(isPublicMethod({ ...base, deprecated: true })).toBe(false);
  });

  test('underscore and unsafe names are inaccessible', () => {
    expect(isPublicMethod({ ...base, name: '_private' })).toBeNull();
    expect(isPublicMethod({ ...base, unsafe: true })).toBeNull();
  });

  test('a missing or non-callable attribute is inaccessible', () => {
    expect(isPublicMethod({ ...base, callable: false })).toBeNull();
  });

  test('class and static methods are inaccessible (Odoo: "cannot be called remotely")', () => {
    expect(isPublicMethod({ ...base, instanceBound: false })).toBeNull();
  });

  test('@api.private anywhere in the MRO is inaccessible', () => {
    expect(isPublicMethod({ ...base, apiPrivate: true })).toBeNull();
  });
});

describe('documentable models and fields', () => {
  const registry = new Set(['res.partner', 'res.company']);

  test('a registry model with read access is documented', () => {
    expect(isDocumentableModel('res.partner', registry, true)).toBe(true);
  });

  test('a ghost model left in the database is skipped', () => {
    expect(isDocumentableModel('ir.min.cron.mixin.test.ghost', registry, true)).toBe(false);
  });

  test('a model without read access is skipped', () => {
    expect(isDocumentableModel('res.partner', registry, false)).toBe(false);
  });

  test('a field must exist on the model and be readable', () => {
    const fields = new Set(['id', 'name']);
    expect(isDocumentableField('name', fields, true)).toBe(true);
    expect(isDocumentableField('missing', fields, true)).toBe(false);
    expect(isDocumentableField('name', fields, false)).toBe(false);
  });
});

describe('docMethodDictionary', () => {
  test('merges the signature with the introducing model and module', () => {
    const signature = parseSignature({ parameters: [{ name: 'a' }] });
    expect(docMethodDictionary(signature, { model: 'res.partner', module: 'base' })).toEqual({
      signature: '(a)',
      parameters: { a: {} },
      model: 'res.partner',
      module: 'base',
    });
  });

  test('falls back to core for a class without model or module', () => {
    const signature = parseSignature({ parameters: [] });
    expect(docMethodDictionary(signature, { model: null, module: null })).toEqual({
      signature: '()',
      parameters: {},
      model: 'core',
      module: 'core',
    });
  });
});
