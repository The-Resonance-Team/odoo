import { describe, expect, test } from 'bun:test';

import {
  formatImportError,
  formatPercent,
  ImportConversionError,
  ImportValidationError,
  ImportWarning,
  sanitizeErrorParams,
} from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:61-81 and
// odoo/addons/base/models/ir_fields.py:48-58.

describe('formatPercent (Python % operator)', () => {
  test('a string parameter fills %s', () => {
    expect(formatPercent("'%s' is not an integer", 'abc')).toBe("'abc' is not an integer");
  });

  test('a tuple parameter fills the placeholders in order', () => {
    expect(formatPercent('%s and %s', ['a', 'b'])).toBe('a and b');
  });

  test('a mapping parameter fills named placeholders', () => {
    expect(formatPercent('field %(field)s at row %(record)s', { field: 'Name', record: 3 })).toBe(
      'field Name at row 3',
    );
  });

  test('%% is an escaped percent and survives one formatting pass', () => {
    expect(formatPercent('100%% done', undefined)).toBe('100% done');
    expect(formatPercent("'%s' for '%%(field)s'", '50%')).toBe("'50%' for '%(field)s'");
  });

  test('missing parameters fail like Python', () => {
    expect(() => formatPercent('%s', undefined)).toThrow('not enough arguments');
    expect(() => formatPercent('%(field)s', 'abc')).toThrow('format requires a mapping');
  });
});

describe('sanitizeErrorParams (ir_fields.py:48-58)', () => {
  test('escapes percent signs in strings, lists and mappings', () => {
    expect(sanitizeErrorParams('50%')).toBe('50%%');
    expect(sanitizeErrorParams(['a%', 1])).toEqual(['a%%', 1]);
    expect(sanitizeErrorParams({ value: '50%', count: 2 })).toEqual({ value: '50%%', count: 2 });
    expect(sanitizeErrorParams(undefined)).toBeUndefined();
  });
});

describe('formatImportError (ir_fields.py:48-58)', () => {
  test('formats and escapes the value so the field placeholder stays', () => {
    const error = formatImportError(
      "'%s' does not seem to be an integer for field '%%(field)s'",
      '10%',
    );
    expect(error).toBeInstanceOf(ImportConversionError);
    expect(error.message).toBe("'10%%' does not seem to be an integer for field '%(field)s'");
  });

  test('keeps the additional info as the second argument', () => {
    const moreinfo = { moreinfo: 'Use 1 for yes and 0 for no' };
    const error = formatImportError(
      "Unknown value '%s' for boolean field '%%(field)s'",
      'maybe',
      moreinfo,
    );
    expect(error.message).toBe("Unknown value 'maybe' for boolean field '%(field)s'");
    expect(error.info).toBe(moreinfo);
  });

  test('a mapping parameter is escaped key by key', () => {
    const error = formatImportError('%(value)s is invalid', { value: 'a%b' });
    expect(error.message).toBe('a%%b is invalid');
  });
});

describe('ImportValidationError (base_import.py:61-81)', () => {
  test('defaults copy the data-loading error structure', () => {
    const error = new ImportValidationError('boom');
    expect(error.toDict()).toEqual({
      type: 'error',
      message: 'boom',
      record: false,
      not_matching_error: true,
      field_path: false,
      field_type: undefined,
    });
  });

  test('the field becomes a one-element field path and the field type is kept', () => {
    const error = new ImportValidationError('bad date', { field: 'date_field', fieldType: 'date' });
    expect(error.fieldPath).toEqual(['date_field']);
    expect(error.fieldType).toBe('date');
  });

  test('the error type can be overridden', () => {
    expect(new ImportValidationError('warn', { errorType: 'warning' }).type).toBe('warning');
  });

  test('ImportWarning is a distinct warning class', () => {
    const warning = new ImportWarning('Found multiple matches');
    expect(warning).toBeInstanceOf(Error);
    expect(warning.message).toBe('Found multiple matches');
  });
});
