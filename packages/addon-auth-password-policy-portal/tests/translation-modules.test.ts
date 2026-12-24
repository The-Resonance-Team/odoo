import { describe, expect, test } from 'bun:test';

import { getFrontendTranslationModules, PASSWORD_POLICY_FRONTEND_MODULE } from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy_portal/models/ir_http.py
//   IrHttp._get_translation_frontend_modules_name :8-11
// The base list is http_routing's ['web'] plus other addons (ir_http.py:309).
// The addon has no tests; expected values are transcribed from the source.

describe('getFrontendTranslationModules (_get_translation_frontend_modules_name)', () => {
  test('appends auth_password_policy to the inherited modules', () => {
    expect(getFrontendTranslationModules(['web'])).toEqual(['web', 'auth_password_policy']);
  });

  test('the module is last and order is preserved', () => {
    expect(getFrontendTranslationModules(['web', 'portal'])).toEqual([
      'web',
      'portal',
      'auth_password_policy',
    ]);
  });

  test('an empty inherited list still gets the module', () => {
    expect(getFrontendTranslationModules([])).toEqual(['auth_password_policy']);
    expect(PASSWORD_POLICY_FRONTEND_MODULE).toBe('auth_password_policy');
  });

  test('a module already present is appended again, as list concatenation does', () => {
    expect(getFrontendTranslationModules(['web', 'auth_password_policy'])).toEqual([
      'web',
      'auth_password_policy',
      'auth_password_policy',
    ]);
  });

  test('does not mutate the inherited list', () => {
    const modules = ['web'];
    getFrontendTranslationModules(modules);
    expect(modules).toEqual(['web']);
  });
});
