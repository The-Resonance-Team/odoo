// Ports of Odoo 20 addons/http_routing language selection helpers
// (ir_http.py get_nearest_lang/_get_default_lang, res_lang.py _get_frontend).
import { describe, expect, test } from 'bun:test';

import {
  defaultLangCode,
  frontendLangs,
  langCodesByUrlCode,
  nearestLang,
  resolveLangUrlCode,
  urlCodesByLang,
} from '../index';

describe('get_nearest_lang (ir_http.py:316-330)', () => {
  const frontend = ['en_US', 'fr_FR'];

  test('exact language wins', () => {
    expect(nearestLang('fr_FR', frontend)).toBe('fr_FR');
  });

  test('short code finds the first matching frontend language', () => {
    expect(nearestLang('fr_BE', frontend)).toBe('fr_FR');
    expect(nearestLang('fr', frontend)).toBe('fr_FR');
    expect(nearestLang('en_GB', frontend)).toBe('en_US');
  });

  test('frontend order decides between same-short languages', () => {
    expect(nearestLang('fr_CA', ['fr_BE', 'fr_FR'])).toBe('fr_BE');
  });

  test('no match, empty and missing codes return null', () => {
    expect(nearestLang('de_DE', frontend)).toBeNull();
    expect(nearestLang('', frontend)).toBeNull();
    expect(nearestLang(null, frontend)).toBeNull();
    expect(nearestLang(undefined, frontend)).toBeNull();
    expect(nearestLang('_x', frontend)).toBeNull();
  });
});

describe('_get_default_lang (ir_http.py:263-267)', () => {
  test('prefers the ir.default partner language', () => {
    expect(defaultLangCode('fr_FR', ['en_US', 'fr_FR'])).toBe('fr_FR');
  });

  test('falls back to the first active language', () => {
    expect(defaultLangCode(null, ['en_US', 'fr_FR'])).toBe('en_US');
    expect(defaultLangCode('', ['en_US', 'fr_FR'])).toBe('en_US');
  });

  test('no active language returns null instead of raising', () => {
    expect(defaultLangCode(null, [])).toBeNull();
  });
});

describe('res.lang._get_frontend (res_lang.py:7-14)', () => {
  const langs = [
    { code: 'en_US', urlCode: 'en' },
    { code: 'fr_FR', urlCode: 'fr' },
  ];

  test('active languages keyed by code keep their order', () => {
    const byCode = frontendLangs(langs);
    expect(Object.keys(byCode)).toEqual(['en_US', 'fr_FR']);
    expect(byCode.fr_FR).toEqual(langs[1]);
  });

  test('url code maps', () => {
    expect(urlCodesByLang(langs)).toEqual({ en_US: 'en', fr_FR: 'fr' });
    expect(langCodesByUrlCode(langs)).toEqual({ en: 'en_US', fr: 'fr_FR' });
  });
});

describe('_url_lang url code resolution (ir_http.py:190-194)', () => {
  const urlCodes = { en_US: 'en', fr_FR: 'fr' };

  test('uses the url_code when the frontend has it', () => {
    expect(resolveLangUrlCode('fr_FR', urlCodes, ['en', 'fr'])).toBe('fr');
  });

  test('falls back to the lang code', () => {
    expect(resolveLangUrlCode('fr_FR', urlCodes, ['en'])).toBe('fr_FR');
    expect(resolveLangUrlCode('[lang]', urlCodes, ['en', 'fr'])).toBe('[lang]');
  });
});
