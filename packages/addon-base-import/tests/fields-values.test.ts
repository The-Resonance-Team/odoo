import { describe, expect, test } from 'bun:test';

import {
  ImportConversionError,
  strToBoolean,
  strToDate,
  strToDatetime,
  strToFloat,
  strToInteger,
  strToJson,
  strToSelection,
} from '../index';

// Odoo 20 source: odoo/addons/base/models/ir_fields.py:209-489.

describe('strToBoolean (ir_fields.py:322-351)', () => {
  test('accepted true values', () => {
    for (const value of ['1', 'true', 'yes', 'TRUE', 'Yes']) {
      expect(strToBoolean('active', value)).toEqual([true, []]);
    }
  });

  test('accepted false values', () => {
    for (const value of ['', '0', 'false', 'no', 'FALSE']) {
      expect(strToBoolean('active', value)).toEqual([false, []]);
    }
  });

  test('translations extend both sets', () => {
    const translations = (source: string) =>
      source === 'yes' ? ['oui'] : source === 'no' ? ['non'] : [];
    expect(strToBoolean('active', 'oui', { booleanTranslations: translations })).toEqual([
      true,
      [],
    ]);
    expect(strToBoolean('active', 'non', { booleanTranslations: translations })).toEqual([
      false,
      [],
    ]);
  });

  test('an unknown value is kept as true with an error', () => {
    const [value, issues] = strToBoolean('active', 'maybe');
    expect(value).toBe(true);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toBeInstanceOf(ImportConversionError);
    expect(issues[0].message).toBe("Unknown value 'maybe' for boolean field '%(field)s'");
  });

  test('a skipped record returns null', () => {
    expect(strToBoolean('active', 'maybe', { importSkipRecords: ['active'] })).toEqual([null, []]);
  });
});

describe('strToInteger and strToFloat (ir_fields.py:353-375)', () => {
  test('integers accept signs, spaces and underscores', () => {
    expect(strToInteger('count', '42')).toEqual([42, []]);
    expect(strToInteger('count', ' -42 ')).toEqual([-42, []]);
    expect(strToInteger('count', '1_000')).toEqual([1000, []]);
  });

  test('a non integer raises', () => {
    expect(() => strToInteger('count', '4.2')).toThrow(
      "'4.2' does not seem to be an integer for field '%(field)s'",
    );
    expect(() => strToInteger('count', 'abc')).toThrow('does not seem to be an integer');
  });

  test('floats accept exponents and infinities', () => {
    expect(strToFloat('amount', '1.5')).toEqual([1.5, []]);
    expect(strToFloat('amount', '1e3')).toEqual([1000, []]);
    expect(strToFloat('amount', 'inf')[0]).toBe(Infinity);
    expect(strToFloat('amount', '-Infinity')[0]).toBe(-Infinity);
  });

  test('a non number raises', () => {
    expect(() => strToFloat('amount', 'abc')).toThrow(
      "'abc' does not seem to be a number for field '%(field)s'",
    );
  });
});

describe('strToDate and strToDatetime (ir_fields.py:383-415)', () => {
  test('dates are normalized to the server format', () => {
    expect(strToDate('date', '2024-01-02')).toEqual(['2024-01-02', []]);
    expect(strToDate('date', '2024-01-02 03:04:05')).toEqual(['2024-01-02', []]);
  });

  test('an invalid date raises', () => {
    expect(() => strToDate('date', 'nope')).toThrow(
      "'nope' does not seem to be a valid date for field '%(field)s'",
    );
  });

  test('datetimes are normalized', () => {
    expect(strToDatetime('dt', '2024-01-02 03:04:05')).toEqual(['2024-01-02 03:04:05', []]);
    expect(strToDatetime('dt', '2024-01-02')).toEqual(['2024-01-02 00:00:00', []]);
  });

  test('the user time zone is applied before writing UTC', () => {
    expect(strToDatetime('dt', '2024-01-15 12:00:00', { timeZone: 'America/New_York' })).toEqual([
      '2024-01-15 17:00:00',
      [],
    ]);
    expect(strToDatetime('dt', '2024-07-15 12:00:00', { timeZone: 'America/New_York' })).toEqual([
      '2024-07-15 16:00:00',
      [],
    ]);
    // Ambiguous fall-back time: fold=1 picks the later instant.
    expect(strToDatetime('dt', '2024-11-03 01:30:00', { timeZone: 'America/New_York' })).toEqual([
      '2024-11-03 06:30:00',
      [],
    ]);
    // Non-existent spring-forward time: the post-transition offset is used.
    expect(strToDatetime('dt', '2024-03-10 02:30:00', { timeZone: 'America/New_York' })).toEqual([
      '2024-03-10 06:30:00',
      [],
    ]);
  });

  test('an invalid datetime raises', () => {
    expect(() => strToDatetime('dt', 'nope')).toThrow(
      "'nope' does not seem to be a valid datetime for field '%(field)s'",
    );
  });
});

describe('strToSelection (ir_fields.py:434-489)', () => {
  const SELECTION = [
    { value: 'draft', label: 'Draft' },
    { value: 'done', label: 'Done' },
  ];

  test('matches the technical value or the label, case insensitively', () => {
    expect(strToSelection('state', 'draft', SELECTION)).toEqual(['draft', []]);
    expect(strToSelection('state', 'DONE', SELECTION)).toEqual(['done', []]);
    expect(strToSelection('state', 'Draft', SELECTION)).toEqual(['draft', []]);
  });

  test('matches label translations', () => {
    const selectionTranslations = (label: string) => (label === 'Draft' ? ['Brouillon'] : []);
    expect(strToSelection('state', 'brouillon', SELECTION, { selectionTranslations })).toEqual([
      'draft',
      [],
    ]);
  });

  test('matches the user-language description of a callable selection', () => {
    const descriptionSelection = [{ value: 'draft', label: 'Brouillon' }];
    expect(strToSelection('state', 'brouillon', SELECTION, { descriptionSelection })).toEqual([
      'draft',
      [],
    ]);
  });

  test('an unknown value raises with the possible values', () => {
    expect(() => strToSelection('state', 'x', SELECTION)).toThrow(
      "Value 'x' not found in selection field '%(field)s'",
    );
    try {
      strToSelection('state', 'x', SELECTION);
    } catch (error) {
      expect(error).toBeInstanceOf(ImportConversionError);
      expect((error as ImportConversionError).info).toEqual({ moreinfo: ['Draft', 'Done'] });
    }
  });

  test('skip and empty options win over the error', () => {
    expect(strToSelection('state', 'x', SELECTION, { importSkipRecords: ['state'] })).toEqual([
      null,
      [],
    ]);
    expect(strToSelection('state', 'x', SELECTION, { importSetEmptyFields: ['state'] })).toEqual([
      false,
      [],
    ]);
  });
});

describe('strToJson (ir_fields.py:209-214)', () => {
  test('valid JSON is parsed', () => {
    expect(strToJson('data', '{"a": 1}')).toEqual([{ a: 1 }, []]);
    expect(strToJson('data', '[1, 2]')).toEqual([[1, 2], []]);
  });

  test('invalid JSON raises', () => {
    expect(() => strToJson('data', 'nope')).toThrow(
      "'nope' does not seem to be a valid JSON for field '%(field)s'",
    );
  });
});
