import { describe, expect, test } from 'bun:test';

import { computeFrontendTranslationModules } from '@odoo/addon-website-mail';

// Odoo 20 source: odoo-old/addons/website_mail/models/ir_http.py:9-12.
// website_mail ships no tests; the expected values are transcribed from the
// source (mods + ['mail']).

describe('computeFrontendTranslationModules (ir_http.py:9-12)', () => {
  test('appends mail to the frontend modules', () => {
    expect(computeFrontendTranslationModules(['website'])).toEqual(['website', 'mail']);
  });

  test('an empty chain yields mail alone', () => {
    expect(computeFrontendTranslationModules([])).toEqual(['mail']);
  });

  test('does not deduplicate an already listed mail', () => {
    expect(computeFrontendTranslationModules(['website', 'mail'])).toEqual([
      'website',
      'mail',
      'mail',
    ]);
  });

  test('keeps the given order and does not mutate the input', () => {
    const modules = ['first', 'second'];
    expect(computeFrontendTranslationModules(modules)).toEqual(['first', 'second', 'mail']);
    expect(modules).toEqual(['first', 'second']);
  });
});
