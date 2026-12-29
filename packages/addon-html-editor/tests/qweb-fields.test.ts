import { describe, expect, test } from 'bun:test';

import {
  htmlFieldContent,
  htmlFieldSanitizeAttributes,
  many2oneBrandingAttributes,
  parseDateValue,
  parseDatetimeValue,
  parseDurationValue,
  parseFloatValue,
  parseImageUrl,
  parseIntegerValue,
  parseMonetaryValue,
  parseSelectionValue,
  textFieldValue,
  translationState,
  valueFromString,
} from '../index';

// Ported from odoo-old/addons/html_editor/tests/test_converter.py and
// odoo-old/addons/html_editor/models/ir_qweb_fields.py
// (commit 67611077d3ee).

describe('basic field conversions', () => {
  test('valueFromString is the identity', () => {
    expect(valueFromString('<p>a</p>')).toBe('<p>a</p>');
  });

  test('textFieldValue strips and falsifies empty text', () => {
    expect(textFieldValue('  foo ')).toBe('foo');
    expect(textFieldValue('   ')).toBe(false);
  });

  test('parseIntegerValue removes the thousands separator', () => {
    expect(parseIntegerValue('42')).toBe(42);
    expect(parseIntegerValue('42 000', ' ')).toBe(42000);
    expect(() => parseIntegerValue('4.2')).toThrow();
  });

  test('parseFloatValue handles separators', () => {
    expect(parseFloatValue('42.567890')).toBe(42.56789);
    expect(parseFloatValue('324 542,56789', ' ', ',')).toBe(324542.56789);
    expect(() => parseFloatValue('abc')).toThrow();
  });

  test('parseMonetaryValue reads the span text', () => {
    expect(parseMonetaryValue('42,77', '', ',')).toBe(42.77);
  });

  test('parseDurationValue is a plain float', () => {
    expect(parseDurationValue(' 3.5 ')).toBe(3.5);
    expect(() => parseDurationValue('x')).toThrow();
  });
});

describe('date and datetime conversions', () => {
  test('parseDateValue round-trips the user format', () => {
    expect(parseDateValue('31/12/2022', '%d/%m/%Y')).toBe('2022-12-31');
    expect(parseDateValue('01/02/2022', '%m/%d/%Y')).toBe('2022-01-02');
    expect(parseDateValue('', '%d/%m/%Y')).toBe(false);
    expect(() => parseDateValue('2022-12-31', '%d/%m/%Y')).toThrow();
  });

  test('parseDatetimeValue keeps naive time without a time zone', () => {
    expect(parseDatetimeValue('31/12/2022 23:30:00', '%d/%m/%Y', '%H:%M:%S')).toBe(
      '2022-12-31 23:30:00',
    );
  });

  test('parseDatetimeValue converts the user time zone to UTC', () => {
    expect(
      parseDatetimeValue('31/12/2022 23:30:00', '%d/%m/%Y', '%H:%M:%S', 'Europe/Brussels'),
    ).toBe('2022-12-31 22:30:00');
    expect(
      parseDatetimeValue('01/07/2022 12:00:00', '%d/%m/%Y', '%H:%M:%S', 'Europe/Brussels'),
    ).toBe('2022-07-01 10:00:00');
  });
});

describe('selection and html conversions', () => {
  test('parseSelectionValue maps a label back to its key', () => {
    const selection: [string, string][] = [
      ['A', 'Alpha'],
      ['B', 'Beta'],
    ];
    expect(parseSelectionValue('Beta', selection)).toBe('B');
    expect(() => parseSelectionValue('Gamma', selection)).toThrow();
  });

  test('htmlFieldContent keeps text then children markup', () => {
    expect(
      htmlFieldContent({
        text: 'a',
        children: [{ outerHtml: '<b>b</b>' }, { outerHtml: '<i>c</i>' }],
      }),
    ).toBe('a\n<b>b</b>\n<i>c</i>');
  });

  test('translationState decides translated or to_translate', () => {
    expect(translationState('fr_FR', 'en_US', 'hello', 'bonjour')).toBe('translated');
    expect(translationState('fr_FR', 'en_US', 'hello', 'hello')).toBe('to_translate');
    expect(translationState('en_US', 'en_US', 'hello', 'other')).toBe('translated');
  });
});

describe('html field sanitize attributes', () => {
  const field = {
    sanitize: true,
    sanitizeOverridable: false,
    sanitizeAttributes: false,
    sanitizeForm: false,
  };

  test('an unsanitized field gets nothing', () => {
    expect(htmlFieldSanitizeAttributes({ ...field, sanitize: false }, false, () => true)).toEqual(
      {},
    );
  });

  test('the sanitize mode follows attributes then form', () => {
    expect(htmlFieldSanitizeAttributes(field, false, () => true)).toEqual({
      'data-oe-sanitize': 'allow_form',
    });
    expect(
      htmlFieldSanitizeAttributes({ ...field, sanitizeForm: true }, false, () => true),
    ).toEqual({ 'data-oe-sanitize': 1 });
    expect(
      htmlFieldSanitizeAttributes({ ...field, sanitizeAttributes: true }, false, () => true),
    ).toEqual({ 'data-oe-sanitize': 'no_block' });
  });

  test('a bypassing user gets no marker', () => {
    const overridable = { ...field, sanitizeOverridable: true };
    expect(htmlFieldSanitizeAttributes(overridable, true, () => false)).toEqual({});
  });

  test('a non-bypassable, non-overridable content prevents edition', () => {
    expect(
      htmlFieldSanitizeAttributes({ ...field, sanitizeOverridable: true }, false, () => false),
    ).toEqual({ 'data-oe-sanitize-prevent-edition': 1 });
  });
});

describe('many2one branding attributes', () => {
  test('brands the current value and the domain', () => {
    expect(
      many2oneBrandingAttributes({ id: 5, model: 'res.partner' }, 'res.partner', [['id', '=', 1]]),
    ).toEqual({
      'data-oe-many2one-id': 5,
      'data-oe-many2one-model': 'res.partner',
      'data-oe-many2one-domain': '[["id","=",1]]',
    });
  });

  test('null text allows a reset and names the comodel', () => {
    expect(many2oneBrandingAttributes(null, 'res.partner', [], true)).toEqual({
      'data-oe-many2one-allowreset': 1,
      'data-oe-many2one-model': 'res.partner',
      'data-oe-many2one-domain': '[]',
    });
  });

  test('a string domain is ignored', () => {
    expect(many2oneBrandingAttributes(null, 'res.partner', 'domain')).toEqual({
      'data-oe-many2one-domain': '[]',
    });
  });
});

describe('parseImageUrl', () => {
  test('attachment by id', () => {
    expect(parseImageUrl('/web/image/123-abc/name.png')).toEqual({
      kind: 'attachment',
      model: 'ir.attachment',
      id: '123',
      field: 'raw',
    });
  });

  test('binary field on a model', () => {
    expect(parseImageUrl('/web/image/res.partner/42/avatar_128')).toEqual({
      kind: 'attachment',
      model: 'res.partner',
      id: '42',
      field: 'avatar_128',
    });
  });

  test('attachment redirect', () => {
    expect(parseImageUrl('/web/image/123-redirect/name.png')).toEqual({
      kind: 'attachment-redirect',
      model: 'ir.attachment',
      id: '123',
      field: 'raw',
    });
  });

  test('local static url', () => {
    expect(parseImageUrl('/my_module/static/img/a.png')).toEqual({
      kind: 'local',
      module: 'my_module',
      rest: 'img/a.png',
    });
  });

  test('remote url', () => {
    expect(parseImageUrl('https://example.com/a.png')).toEqual({
      kind: 'remote',
      url: 'https://example.com/a.png',
    });
  });

  test('empty src', () => {
    expect(parseImageUrl('')).toBe(false);
  });
});
