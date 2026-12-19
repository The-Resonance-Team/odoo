import { describe, expect, test } from 'bun:test';

import {
  TOTP_CODE_FORMAT_MESSAGE,
  TOTP_CODE_REUSE_MESSAGE,
  TOTP_INVALID_CODE_MESSAGE,
  TOTP_MFA_URL,
  TotpError,
  canDisableTotp,
  checkTotpCredentials,
  computeMfaType,
  computeMfaUrl,
  computeSessionTokenFields,
  computeTotpEnabled,
  normalizeTotpToken,
  trySettingTotp,
  usesApiKeysOnly,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/res_users.py
// Secret for ASCII '12345678901234567890'; at t=59 the window is 0..2 and the
// counter codes are 755224, 287082, 359152 (RFC 4226).
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

function errorOf(run: () => unknown): TotpError {
  try {
    run();
  } catch (error) {
    return error as TotpError;
  }
  throw new Error('expected a TotpError');
}

describe('checkTotpCredentials (res_users.py:74-96)', () => {
  test('a matching code returns the counter and the auth dict', () => {
    expect(
      checkTotpCredentials({ secret: SECRET, token: 287082, lastCounter: 0, uid: 7, now: 59 }),
    ).toEqual({
      kind: 'success',
      counter: 1,
      auth: { uid: 7, auth_method: 'totp', mfa: 'default' },
    });
  });

  test('a code outside the window is invalid', () => {
    expect(
      checkTotpCredentials({ secret: SECRET, token: 969429, lastCounter: 0, uid: 7, now: 59 }),
    ).toEqual({ kind: 'invalid', message: TOTP_INVALID_CODE_MESSAGE });
  });

  test('a counter at or below the last one is a reuse', () => {
    expect(
      checkTotpCredentials({ secret: SECRET, token: 287082, lastCounter: 1, uid: 7, now: 59 }),
    ).toEqual({ kind: 'reuse', message: TOTP_CODE_REUSE_MESSAGE });
    expect(
      checkTotpCredentials({ secret: SECRET, token: 755224, lastCounter: 1, uid: 7, now: 59 }),
    ).toEqual({ kind: 'reuse', message: TOTP_CODE_REUSE_MESSAGE });
  });

  test('a last counter of zero is falsy and skips the reuse check', () => {
    expect(
      checkTotpCredentials({ secret: SECRET, token: 755224, lastCounter: 0, uid: 7, now: 59 }),
    ).toMatchObject({ kind: 'success', counter: 0 });
    expect(
      checkTotpCredentials({ secret: SECRET, token: 755224, lastCounter: null, uid: 7, now: 59 }),
    ).toMatchObject({ kind: 'success', counter: 0 });
  });

  test('a malformed stored secret raises the base32 error', () => {
    const error = errorOf(() =>
      checkTotpCredentials({ secret: 'not base32', token: 1, lastCounter: 0, uid: 7, now: 59 }),
    );
    expect(error).toBeInstanceOf(TotpError);
    expect(error.code).toBe('invalid-secret');
  });
});

describe('trySettingTotp (res_users.py:98-118)', () => {
  test('a valid code stores the normalized secret and its counter', () => {
    expect(
      trySettingTotp({
        secret: 'gezd gnbv gy3t qojq gezd gnbv gy3t qojq',
        code: 287082,
        totpEnabled: false,
        isSelf: true,
        now: 59,
      }),
    ).toEqual({ kind: 'set', secret: SECRET, counter: 1 });
  });

  test('an enabled 2FA is rejected before anything else', () => {
    expect(
      trySettingTotp({ secret: SECRET, code: 1, totpEnabled: true, isSelf: false, now: 59 }),
    ).toEqual({ kind: 'rejected', reason: 'already-enabled' });
  });

  test('another user cannot be configured', () => {
    expect(
      trySettingTotp({ secret: SECRET, code: 287082, totpEnabled: false, isSelf: false, now: 59 }),
    ).toEqual({ kind: 'rejected', reason: 'not-self' });
  });

  test('a wrong code is rejected', () => {
    expect(
      trySettingTotp({ secret: SECRET, code: 969429, totpEnabled: false, isSelf: true, now: 59 }),
    ).toEqual({ kind: 'rejected', reason: 'invalid-code' });
  });

  test('a malformed secret raises instead of rejecting', () => {
    const error = errorOf(() =>
      trySettingTotp({
        secret: 'abc',
        code: 1,
        totpEnabled: false,
        isSelf: true,
        now: 59,
      }),
    );
    expect(error.code).toBe('invalid-secret');
  });
});

describe('computeTotpEnabled (res_users.py:57-64)', () => {
  test('with access the secret decides', () => {
    expect(computeTotpEnabled({ secret: SECRET, hasTotpAccess: true, isSelf: false })).toBe(true);
    expect(computeTotpEnabled({ secret: null, hasTotpAccess: true, isSelf: true })).toBe(false);
    expect(computeTotpEnabled({ secret: '', hasTotpAccess: true, isSelf: true })).toBe(false);
  });

  test('without access only the current user keeps the secret answer', () => {
    expect(computeTotpEnabled({ secret: SECRET, hasTotpAccess: false, isSelf: true })).toBe(true);
    expect(computeTotpEnabled({ secret: SECRET, hasTotpAccess: false, isSelf: false })).toBe(false);
  });
});

describe('MFA helpers (res_users.py:43-72)', () => {
  test('the base MFA type wins when set, otherwise totp when enabled', () => {
    expect(computeMfaType('password', true)).toBe('password');
    expect(computeMfaType(null, true)).toBe('totp');
    expect(computeMfaType(null, false)).toBeNull();
  });

  test('the base MFA url wins when set, otherwise the totp page', () => {
    expect(computeMfaUrl('/web/login/other', 'totp')).toBe('/web/login/other');
    expect(computeMfaUrl(null, 'totp')).toBe(TOTP_MFA_URL);
    expect(computeMfaUrl(null, 'password')).toBeNull();
  });

  test('2FA forbids password-based RPC', () => {
    expect(usesApiKeysOnly(true, false)).toBe(true);
    expect(usesApiKeysOnly(false, true)).toBe(true);
    expect(usesApiKeysOnly(false, false)).toBe(false);
  });

  test('the secret joins the session token fields', () => {
    expect([...computeSessionTokenFields(new Set(['login']))].sort()).toEqual([
      'login',
      'totp_secret',
    ]);
  });
});

describe('normalizeTotpToken (ir_http.py:11-14, home.py:47-50)', () => {
  test('removes whitespace and parses the decimal integer', () => {
    expect(normalizeTotpToken(' 123 456 ')).toBe(123456);
    expect(normalizeTotpToken('0012')).toBe(12);
  });

  test('a non-numeric token raises the format error', () => {
    const error = errorOf(() => normalizeTotpToken('12a'));
    expect(error).toBeInstanceOf(TotpError);
    expect(error.code).toBe('invalid-code-format');
    expect(error.message).toBe(TOTP_CODE_FORMAT_MESSAGE);
    expect(() => normalizeTotpToken('')).toThrow(TotpError);
  });
});

describe('canDisableTotp (res_users.py:154-159)', () => {
  test('self, admin or superuser may disable', () => {
    expect(canDisableTotp({ isSelf: true, isAdmin: false, isSuperuser: false })).toBe(true);
    expect(canDisableTotp({ isSelf: false, isAdmin: true, isSuperuser: false })).toBe(true);
    expect(canDisableTotp({ isSelf: false, isAdmin: false, isSuperuser: true })).toBe(true);
    expect(canDisableTotp({ isSelf: false, isAdmin: false, isSuperuser: false })).toBe(false);
  });
});
