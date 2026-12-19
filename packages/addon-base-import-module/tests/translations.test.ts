import { describe, expect, test } from 'bun:test';

import {
  defaultTranslationLang,
  getBaseLangs,
  isJavascriptTranslation,
  JAVASCRIPT_TRANSLATION_COMMENT,
  resourceAttachmentPatterns,
  translationDisplayPath,
  translationExtractionMethod,
  webclientTranslationMessages,
} from '../index';

// Odoo 20 source: odoo/tools/translate.py:68 and 2416-2427, and
// addons/base_import_module/models/ir_module.py:628-711.
describe('getBaseLangs (translate.py:2416-2427)', () => {
  test('base language first, then the locale', () => {
    expect(getBaseLangs('fr_FR')).toEqual(['fr', 'fr_FR']);
    expect(getBaseLangs('fr')).toEqual(['fr']);
    expect(getBaseLangs('en_US')).toEqual(['en', 'en_US']);
  });

  test('extra base languages', () => {
    expect(getBaseLangs('es_MX')).toEqual(['es', 'es_419', 'es_MX']);
    expect(getBaseLangs('es_419')).toEqual(['es', 'es_419']);
    expect(getBaseLangs('es_ES')).toEqual(['es', 'es_ES']);
    expect(getBaseLangs('zh_HK')).toEqual(['zh', 'zh_TW', 'zh_HK']);
  });
});

describe('webclient translations (ir_module.py:628-660)', () => {
  test('the language falls back to the context then en_US', () => {
    expect(defaultTranslationLang(undefined, undefined)).toBe('en_US');
    expect(defaultTranslationLang(undefined, 'fr_FR')).toBe('fr_FR');
    expect(defaultTranslationLang('nl_NL', 'fr_FR')).toBe('nl_NL');
  });

  test('only non-empty values commented as JavaScript are kept', () => {
    expect(JAVASCRIPT_TRANSLATION_COMMENT).toBe('odoo-javascript');
    expect(isJavascriptTranslation({ value: 'baz', comments: ['odoo-javascript'] })).toBe(true);
    expect(isJavascriptTranslation({ value: 'baz', comments: [] })).toBe(false);
    expect(isJavascriptTranslation({ value: '', comments: ['odoo-javascript'] })).toBe(false);
  });

  test('the payload is a tuple of id/string messages in Odoo', () => {
    // tests/test_import_module.py::test_import_zip
    expect(
      webclientTranslationMessages(
        new Map([
          ['baz', 'qux'],
          ['foo', 'dumb'],
        ]),
      ),
    ).toEqual({
      messages: [
        { id: 'baz', string: 'qux' },
        { id: 'foo', string: 'dumb' },
      ],
    });
    expect(webclientTranslationMessages({ baz: 'qux' })).toEqual({
      messages: [{ id: 'baz', string: 'qux' }],
    });
  });
});

describe('resource attachment translations (ir_module.py:662-711)', () => {
  test('the extractor depends on the file extension', () => {
    expect(translationExtractionMethod('/bar/static/src/js/bar.js')).toEqual({
      extractMethod: 'odoo.tools.babel:extract_javascript',
      keywords: { _t: null },
    });
    expect(translationExtractionMethod('/bar/static/src/js/bar.xml')).toEqual({
      extractMethod: 'odoo.tools.translate:babel_extract_qweb',
      keywords: {},
    });
  });

  test('the display path is addons + url', () => {
    expect(translationDisplayPath('/bar/static/src/js/bar.js')).toBe(
      'addons/bar/static/src/js/bar.js',
    );
  });

  test('underscores are escaped in the SQL LIKE patterns', () => {
    expect(resourceAttachmentPatterns('my_module')).toEqual({
      js: '/my\\_module/static/src/%.js',
      xml: '/my\\_module/static/src/%.xml',
    });
  });
});
