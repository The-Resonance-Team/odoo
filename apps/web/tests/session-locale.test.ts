import { describe, expect, test } from 'bun:test';

import { sessionLanguage } from '../src/core/session-locale';

describe('sessionLanguage', () => {
  test("prefers the user's context language", () => {
    expect(
      sessionLanguage({ user_context: { lang: 'vi_VN' }, bundle_params: { lang: 'en_US' } }),
    ).toBe('vi_VN');
  });

  test('falls back to the bundle language', () => {
    expect(sessionLanguage({ user_context: {}, bundle_params: { lang: 'fr_FR' } })).toBe('fr_FR');
  });

  test('falls back to en_US without a language', () => {
    expect(sessionLanguage({})).toBe('en_US');
    expect(sessionLanguage({ user_context: { lang: '' }, bundle_params: { lang: '' } })).toBe(
      'en_US',
    );
    expect(sessionLanguage({ user_context: { lang: 7 } })).toBe('en_US');
  });
});
