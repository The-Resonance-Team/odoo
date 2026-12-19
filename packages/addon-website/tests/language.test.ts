import { describe, expect, test } from 'bun:test';

import {
  assignHreflangs,
  defaultLanguage,
  onchangeLanguageIds,
  resConfigOnchangeLanguageIds,
} from '../index';

// Odoo 20 sources: addons/website/models/res_lang.py, website.py and
// res_config_settings.py.

describe('assignHreflangs (res_lang.py:18-54)', () => {
  test('the first language of a group is shortened, the others keep the locale', () => {
    expect(assignHreflangs([{ code: 'en_US' }, { code: 'en_GB' }, { code: 'fr_FR' }])).toEqual([
      { code: 'en_US', hreflang: 'en' },
      { code: 'en_GB', hreflang: 'en-gb' },
      { code: 'fr_FR', hreflang: 'fr' },
    ]);
  });

  test('es_419 is the shortened Spanish when it exists', () => {
    expect(assignHreflangs([{ code: 'es_ES' }, { code: 'es_419' }])).toEqual([
      { code: 'es_ES', hreflang: 'es-es' },
      { code: 'es_419', hreflang: 'es' },
    ]);
  });

  test('without es_419 the first Spanish is shortened', () => {
    expect(assignHreflangs([{ code: 'es_ES' }, { code: 'es_MX' }])).toEqual([
      { code: 'es_ES', hreflang: 'es' },
      { code: 'es_MX', hreflang: 'es-mx' },
    ]);
  });
});

describe('onchangeLanguageIds (website.py:215-219)', () => {
  test('a removed default language is replaced by the first one', () => {
    expect(onchangeLanguageIds({ languageIds: [1, 3], defaultLangId: 2 })).toBe(1);
  });

  test('an existing default is kept, and nothing changes without languages', () => {
    expect(onchangeLanguageIds({ languageIds: [1, 3], defaultLangId: 3 })).toBe(3);
    expect(onchangeLanguageIds({ languageIds: [], defaultLangId: 2 })).toBe(2);
  });
});

describe('resConfigOnchangeLanguageIds (res_config_settings.py:187-196)', () => {
  test('no language falls back to the default language', () => {
    expect(
      resConfigOnchangeLanguageIds({
        languageIds: [],
        websiteDefaultLangId: null,
        fallbackDefaultLangId: 9,
      }),
    ).toEqual({ websiteDefaultLangId: 9, websiteLanguageCount: 0 });
  });

  test('a removed default becomes the first language', () => {
    expect(
      resConfigOnchangeLanguageIds({
        languageIds: [4, 5],
        websiteDefaultLangId: 9,
        fallbackDefaultLangId: 9,
      }),
    ).toEqual({ websiteDefaultLangId: 4, websiteLanguageCount: 2 });
  });

  test('an existing default is kept', () => {
    expect(
      resConfigOnchangeLanguageIds({
        languageIds: [4, 5],
        websiteDefaultLangId: 5,
        fallbackDefaultLangId: 9,
      }),
    ).toEqual({ websiteDefaultLangId: 5, websiteLanguageCount: 2 });
  });
});

describe('defaultLanguage (website.py:124-128)', () => {
  test('the partner default language wins when active', () => {
    expect(defaultLanguage({ partnerDefaultLangId: 5, activeLangIds: [1, 5] })).toBe(5);
  });

  test('otherwise the first active language', () => {
    expect(defaultLanguage({ partnerDefaultLangId: null, activeLangIds: [1, 5] })).toBe(1);
    expect(defaultLanguage({ partnerDefaultLangId: 9, activeLangIds: [1, 5] })).toBe(9);
    expect(defaultLanguage({ partnerDefaultLangId: null, activeLangIds: [] })).toBeNull();
  });
});
