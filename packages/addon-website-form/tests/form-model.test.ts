import { describe, expect, test } from 'bun:test';
import {
  DEFAULT_FORM_MODEL,
  getCustomField,
  getDefaultFieldType,
  getFormCacheKey,
  getModelName,
  getQuotesEncodedName,
  isFieldRequired,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/static/src/builder/plugins/form/utils.js.
describe('getModelName', () => {
  test('falls back to mail.mail', () => {
    expect(DEFAULT_FORM_MODEL).toBe('mail.mail');
    expect(getModelName()).toBe('mail.mail');
    expect(getModelName('')).toBe('mail.mail');
    expect(getModelName('res.partner')).toBe('res.partner');
  });
});

describe('getFormCacheKey', () => {
  test('sorts hidden inputs by name', () => {
    expect(
      getFormCacheKey('res.partner', [
        { name: 'b', value: '2' },
        { name: 'a', value: '1' },
      ]),
    ).toEqual({
      cacheKey: 'res.partner/a/1/b/2',
      model: 'res.partner',
      propertyOrigins: { a: '1', b: '2' },
    });
  });

  test('defaults the model', () => {
    expect(getFormCacheKey(undefined, [])).toEqual({
      cacheKey: 'mail.mail',
      model: 'mail.mail',
      propertyOrigins: {},
    });
  });
});

describe('getCustomField', () => {
  test('provides three default options', () => {
    expect(getCustomField('selection', 'x')).toEqual({
      name: 'x',
      custom: true,
      type: 'selection',
      records: [
        { id: 'Option 1', display_name: 'Option 1' },
        { id: 'Option 2', display_name: 'Option 2' },
        { id: 'Option 3', display_name: 'Option 3' },
      ],
    });
  });
});

describe('getQuotesEncodedName', () => {
  test('encodes double quotes', () => {
    expect(getQuotesEncodedName('a"b')).toBe('a&quot;b');
    expect(getQuotesEncodedName('plain')).toBe('plain');
  });
});

describe('isFieldRequired', () => {
  test('is true for a required or model-required field', () => {
    expect(isFieldRequired({ required: true })).toBe(true);
    expect(isFieldRequired({ modelRequired: true })).toBe(true);
    expect(isFieldRequired({})).toBe(false);
  });
});

describe('getDefaultFieldType', () => {
  test('turns a single-choice field with more than five options into a dropdown', () => {
    const records = Array.from({ length: 6 }, (_, index) => index);
    expect(getDefaultFieldType({ type: 'selection', records })).toBe('many2one');
    expect(getDefaultFieldType({ type: 'selection', records: records.slice(0, 5) })).toBe(
      'selection',
    );
    expect(getDefaultFieldType({ type: 'many2one', relation: 'res.partner', records })).toBe(
      'many2one',
    );
  });

  test('keeps other types', () => {
    expect(getDefaultFieldType({ type: 'char' })).toBe('char');
    expect(getDefaultFieldType({ type: 'integer', records: [1, 2, 3, 4, 5, 6] })).toBe('integer');
  });
});
