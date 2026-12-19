import { describe, expect, test } from 'bun:test';

import {
  dbIdFor,
  excludeRefFields,
  getImportFieldPath,
  onlyRefFields,
  referencingSubfield,
  strToMany2Many,
  strToMany2One,
  strToMany2OneReference,
} from '../index';

// Odoo 20 source: odoo/addons/base/models/ir_fields.py:15-20, 60-95, 491-692.

describe('reference helpers (ir_fields.py:15-20)', () => {
  test('only and exclude referencing fields', () => {
    const record = { name: 'A', id: 'ext', '.id': '4' };
    expect(onlyRefFields(record)).toEqual({ id: 'ext', '.id': '4' });
    expect(excludeRefFields(record)).toEqual({ name: 'A' });
  });

  test('referencingSubfield returns the single reference', () => {
    expect(referencingSubfield({ '': 'A' })).toEqual([null, []]);
    expect(referencingSubfield({ id: 'ext' })).toEqual(['id', []]);
    expect(referencingSubfield({ '.id': '4' })).toEqual(['.id', []]);
  });

  test('an empty record cannot be unpacked', () => {
    expect(() => referencingSubfield({})).toThrow(
      'not enough values to unpack (expected 1, got 0)',
    );
  });

  test('non-reference subfields are refused', () => {
    expect(() => referencingSubfield({ name: 'A' })).toThrow(
      'Can not create Many-To-One records indirectly, import the field separately',
    );
  });

  test('several references are ambiguous', () => {
    expect(() => referencingSubfield({ id: 'B', '.id': '4' })).toThrow(
      "Ambiguous specification for field '%(field)s', only provide one of name, external id or database id",
    );
  });
});

describe('getImportFieldPath (ir_fields.py:60-95)', () => {
  test('prefixes the parent hierarchy and follows nested lists', () => {
    expect(getImportFieldPath('child_id', [{ type: 'x' }], ['partner_id'])).toEqual([
      'partner_id',
      'child_id',
      'type',
    ]);
    expect(getImportFieldPath('name', 'plain')).toEqual(['name']);
  });
});

describe('dbIdFor (ir_fields.py:491-607)', () => {
  test('a database id exists', () => {
    expect(
      dbIdFor('partner_id', 'res.partner', '.id', '12', { modelRecordExists: () => true }),
    ).toEqual([12, []]);
  });

  test('a falsy database id reference is empty', () => {
    expect(dbIdFor('partner_id', 'res.partner', '.id', '0')).toEqual([false, []]);
  });

  test('an invalid database id raises', () => {
    expect(() => dbIdFor('partner_id', 'res.partner', '.id', 'abc')).toThrow(
      "Invalid database id 'abc' for the field '%(field)s'",
    );
  });

  test('a missing database id raises', () => {
    expect(() =>
      dbIdFor('partner_id', 'res.partner', '.id', '12', { modelRecordExists: () => false }),
    ).toThrow("No matching record found for database id '12' in field '%(field)s'");
  });

  test('an external id is resolved and the current module prefixes bare ids', () => {
    const seen: string[] = [];
    const resolver = (xmlid: string) => {
      seen.push(xmlid);
      return 7;
    };
    expect(
      dbIdFor('partner_id', 'res.partner', 'id', 'base.partner_1', { xmlidToRecordId: resolver }),
    ).toEqual([7, []]);
    expect(
      dbIdFor('partner_id', 'res.partner', 'id', 'partner_1', {
        xmlidToRecordId: resolver,
        importCurrentModule: 'base',
      }),
    ).toEqual([7, []]);
    expect(seen).toEqual(['base.partner_1', 'base.partner_1']);
  });

  test('a name with several matches warns and keeps the first', () => {
    const [id, warnings] = dbIdFor('partner_id', 'res.partner', null, 'A', {
      nameSearch: () => [
        [1, 'A'],
        [2, 'A (copy)'],
      ],
    });
    expect(id).toBe(1);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toBe(
      'Found multiple matches for value "A" in field "%(field)s" (2 matches)',
    );
  });

  test('an unmatched name raises', () => {
    expect(() =>
      dbIdFor('partner_id', 'res.partner', null, 'Nope', { nameSearch: () => [] }),
    ).toThrow("No matching record found for name 'Nope' in field '%(field)s'");
  });

  test('name_create failures report the model description', () => {
    // name_create is attempted when enabled; a failure reports the model description.
    const deps = {
      nameSearch: () => [] as [number, string][],
      nameCreateEnabledFields: { partner_id: true },
      nameCreate: () => {
        throw new Error('nope');
      },
      modelDescription: () => 'Partner',
    };
    expect(() => dbIdFor('partner_id', 'res.partner', null, 'Nope', deps)).toThrow(
      "No matching record found for name 'Nope' in field '%(field)s' and the following error was encountered when we attempted to create one: Cannot create new 'Partner' records from their name alone.",
    );
  });

  test('the import options can empty or skip instead of raising', () => {
    expect(
      dbIdFor('partner_id', 'res.partner', null, 'Nope', {
        nameSearch: () => [],
        importFile: true,
        importSetEmptyFields: ['partner_id'],
      }),
    ).toEqual([null, []]);
    expect(
      dbIdFor('partner_id', 'res.partner', null, 'Nope', {
        nameSearch: () => [],
        importFile: true,
        importSkipRecords: ['partner_id'],
      }),
    ).toEqual([null, []]);
  });
});

describe('many2one and many2many converters (ir_fields.py:658-692)', () => {
  test('many2one resolves its single reference', () => {
    expect(strToMany2One('partner_id', 'res.partner', [{ id: '3' }], () => [3, []])).toEqual([
      3,
      [],
    ]);
  });

  test('many2one expects exactly one record', () => {
    expect(() => strToMany2One('partner_id', 'res.partner', [], () => [3, []])).toThrow(
      'too many values',
    );
  });

  test('many2one_reference is an integer', () => {
    expect(strToMany2OneReference('ref', '42')).toEqual([42, []]);
    expect(() => strToMany2OneReference('ref', 'x')).toThrow('does not seem to be an integer');
  });

  test('many2many returns a set command by default', () => {
    const [commands, warnings] = strToMany2Many(
      'tag_ids',
      [{ id: '1,2' }],
      (_subfield, reference) => [Number(reference), []],
    );
    expect(commands).toEqual([[6, 0, [1, 2]]]);
    expect(warnings).toEqual([]);
  });

  test('many2many returns link commands when updating', () => {
    const [commands] = strToMany2Many(
      'tag_ids',
      [{ id: '1,2' }],
      (_subfield, reference) => [Number(reference), []],
      {
        updateMany2many: true,
      },
    );
    expect(commands).toEqual([
      [4, 1, 0],
      [4, 2, 0],
    ]);
  });

  test('unresolved references are dropped with the empty option', () => {
    const [commands] = strToMany2Many(
      'tag_ids',
      [{ id: '1,x' }],
      (_subfield, reference) => (reference === 'x' ? [null, []] : [Number(reference), []]),
      { importSetEmptyFields: ['tag_ids'] },
    );
    expect(commands).toEqual([[6, 0, [1]]]);
  });

  test('unresolved references skip the record with the skip option', () => {
    const [commands] = strToMany2Many('tag_ids', [{ id: '1,x' }], () => [null, []], {
      importSkipRecords: ['tag_ids'],
    });
    expect(commands).toBeNull();
  });
});
