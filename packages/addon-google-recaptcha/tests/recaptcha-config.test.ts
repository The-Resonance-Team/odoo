import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_RECAPTCHA_ENABLED,
  DEFAULT_RECAPTCHA_MIN_SCORE,
  RECAPTCHA_CONFIG_KEYS,
  RECAPTCHA_SESSION_PUBLIC_KEY,
  addPublicKeyToSessionInfo,
  resolveRecaptchaEnabled,
  resolveRecaptchaMinScore,
} from '../index';

// Expected values transcribed from res_config_settings.py:9-17 and
// ir_http.py:25-33 (pinned Odoo 20 checkout 67611077d3ee).

describe('recaptcha configuration', () => {
  test('settings fields map to the same config parameter keys', () => {
    expect(RECAPTCHA_CONFIG_KEYS).toEqual({
      enabled: 'enable_recaptcha',
      publicKey: 'recaptcha_public_key',
      privateKey: 'recaptcha_private_key',
      minScore: 'recaptcha_min_score',
    });
    expect(DEFAULT_RECAPTCHA_ENABLED).toBe(true);
    expect(DEFAULT_RECAPTCHA_MIN_SCORE).toBe(0.7);
  });

  test('a missing enabled parameter keeps the True default', () => {
    expect(resolveRecaptchaEnabled(undefined)).toBe(true);
    expect(resolveRecaptchaEnabled(null)).toBe(true);
    expect(resolveRecaptchaEnabled(true)).toBe(true);
    expect(resolveRecaptchaEnabled(false)).toBe(false);
  });

  test('a missing minimum score keeps the 0.7 default', () => {
    expect(resolveRecaptchaMinScore(undefined)).toBe(0.7);
    expect(resolveRecaptchaMinScore(null)).toBe(0.7);
    expect(resolveRecaptchaMinScore(0)).toBe(0);
    expect(resolveRecaptchaMinScore(0.3)).toBe(0.3);
  });

  test('the public key is added only when set and enabled', () => {
    const info: Record<string, unknown> = { uid: 1 };
    expect(addPublicKeyToSessionInfo(info, { publicKey: 'site-key' })).toBe(info);
    expect(info).toEqual({ uid: 1, [RECAPTCHA_SESSION_PUBLIC_KEY]: 'site-key' });
  });

  test('no key or a disabled setting leaves the session info untouched', () => {
    expect(addPublicKeyToSessionInfo({}, { publicKey: '' })).toEqual({});
    expect(addPublicKeyToSessionInfo({}, { publicKey: null })).toEqual({});
    expect(addPublicKeyToSessionInfo({}, {})).toEqual({});
    expect(addPublicKeyToSessionInfo({}, { publicKey: 'k', enabled: false })).toEqual({});
    expect(addPublicKeyToSessionInfo({}, { publicKey: 'k', enabled: true })).toEqual({
      [RECAPTCHA_SESSION_PUBLIC_KEY]: 'k',
    });
  });
});
