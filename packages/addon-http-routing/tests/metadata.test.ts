// Ports of Odoo 20 addons/http_routing field lists and selection helpers:
// ir_qweb.py _prepare_environment and ir_http translation module lists.
import { describe, expect, test } from 'bun:test';

import {
  appendTranslationModules,
  HTTP_QWEB_HELPERS,
  TRANSLATION_FRONTEND_MODULES,
  TRANSLATION_FRONTEND_MODULES_DOMAIN,
  TRANSLATION_URL,
  translationFrontendModules,
} from '../index';

describe('ir.qweb._prepare_environment (ir_qweb.py:8-15)', () => {
  test('the QWeb helpers map value names to ir.http methods', () => {
    expect(HTTP_QWEB_HELPERS).toEqual([
      ['slug', '_slug'],
      ['unslug_url', '_unslug_url'],
      ['url_for', '_url_for'],
      ['url_localized', '_url_localized'],
    ]);
  });
});

describe('frontend translation modules (ir_http.py:292-313)', () => {
  test('defaults', () => {
    expect(TRANSLATION_FRONTEND_MODULES).toEqual(['web']);
    expect(TRANSLATION_FRONTEND_MODULES_DOMAIN).toEqual([]);
    expect(TRANSLATION_URL).toBe('/website/translations');
  });

  test('a domain that is not always true appends the installed search result', () => {
    expect(translationFrontendModules(['web'], true, ['ignored'])).toEqual(['web']);
    expect(translationFrontendModules(['web'], false, ['website'])).toEqual(['web', 'website']);
  });

  test('the mods parameter is split and appended, duplicates kept', () => {
    expect(appendTranslationModules(['web'], 'a,b')).toEqual(['web', 'a', 'b']);
    expect(appendTranslationModules(['web'], '')).toEqual(['web']);
    expect(appendTranslationModules(['web'], null)).toEqual(['web']);
  });
});
