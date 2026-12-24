import { describe, expect, test } from 'bun:test';

import {
  buildTotpMailAuthInfo,
  checkTotpRateLimit,
  computeTotpMailCode,
  computeTotpMailCodeForUser,
  computeTotpMailKey,
  matchTotpMailCode,
  signDatabaseHmac,
  TOTP_MAIL_CODE_ERROR,
  TOTP_MAIL_CODE_EXPIRATION_SECONDS,
  TOTP_MAIL_CODE_TIMESTEP,
  TOTP_MAIL_CODE_WINDOW,
  TOTP_MAIL_NO_CODE,
  TOTP_RATE_LIMIT_MESSAGES,
  TOTP_RATE_LIMITS,
  totpMailCounter,
  totpMailKeyMessage,
  TotpMailError,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee) :113-176 and auth_totp/models/{res_users,totp}.py. Expected
// values were computed with CPython's hmac/hashlib and struct on the same
// inputs, not with this port.
const NOW = 1766563200; // 2025-12-24T04:00:00Z
const LOGIN_DATE = 'datetime.datetime(2026, 12, 24, 9, 30)';
const KEY = computeTotpMailKey({
  databaseSecret: 'db-secret',
  userId: 7,
  login: 'admin@example.com',
  loginDateRepr: LOGIN_DATE,
});
const CODE = '343796';

describe('_get_totp_mail_key (res_users.py:158-161)', () => {
  test('the signed message is the (id, login, login_date) tuple', () => {
    expect(totpMailKeyMessage(7, 'admin@example.com', LOGIN_DATE)).toBe(
      "(7, 'admin@example.com', datetime.datetime(2026, 12, 24, 9, 30))",
    );
  });

  test('a missing login date is Odoo False', () => {
    expect(totpMailKeyMessage(7, 'admin@example.com')).toBe("(7, 'admin@example.com', False)");
  });

  test('matches the Odoo HMAC-SHA256 of repr((scope, message))', () => {
    expect(KEY).toBe('98d376dc1e8ec303ccac450888192c0bd9c04bea91fca2eab8d6a0cfc01b1033');
    expect(
      computeTotpMailKey({
        databaseSecret: 'db-secret',
        userId: 7,
        login: 'admin@example.com',
      }),
    ).toBe('ea286459b82341818cafde147c3ab096f5a9738600a920cf32a800a140b66e1e');
  });

  test('signs an arbitrary scope and message (odoo.tools.misc.hmac)', () => {
    expect(signDatabaseHmac('secret', 'scope', "(1, 'x')")).toBe(
      'f2482f9aa3e65a04bd801907a655128a7c62e9ca6d1ecf3007ddbe087b871416',
    );
  });
});

describe('_get_totp_mail_code (res_users.py:163-176)', () => {
  test('the counter is the hour', () => {
    expect(TOTP_MAIL_CODE_TIMESTEP).toBe(3600);
    expect(totpMailCounter(NOW)).toBe(490712);
  });

  test('the code is the zero-padded 6-digit HOTP', () => {
    expect(computeTotpMailCode(KEY, NOW)).toBe(CODE);
  });

  test('sudo sees the code', () => {
    expect(
      computeTotpMailCodeForUser({
        databaseSecret: 'db-secret',
        userId: 7,
        login: 'admin@example.com',
        loginDateRepr: LOGIN_DATE,
        nowSeconds: NOW,
        su: true,
        session: null,
      }),
    ).toBe(CODE);
  });

  test('a pre-authenticated session sees the code', () => {
    expect(
      computeTotpMailCodeForUser({
        databaseSecret: 'db-secret',
        userId: 7,
        login: 'admin@example.com',
        loginDateRepr: LOGIN_DATE,
        nowSeconds: NOW,
        su: false,
        session: { uid: null, preUid: 7 },
      }),
    ).toBe(CODE);
  });

  test('anyone else gets 000000', () => {
    const input = {
      databaseSecret: 'db-secret',
      userId: 7,
      login: 'admin@example.com',
      loginDateRepr: LOGIN_DATE,
      nowSeconds: NOW,
      su: false,
    };
    expect(computeTotpMailCodeForUser({ ...input, session: null })).toBe(TOTP_MAIL_NO_CODE);
    expect(computeTotpMailCodeForUser({ ...input, session: { uid: 99, preUid: 7 } })).toBe(
      TOTP_MAIL_NO_CODE,
    );
    expect(computeTotpMailCodeForUser({ ...input, session: { uid: null, preUid: 8 } })).toBe(
      TOTP_MAIL_NO_CODE,
    );
  });

  test('the template expiration is one hour', () => {
    expect(TOTP_MAIL_CODE_EXPIRATION_SECONDS).toBe(3600);
  });
});

describe('_check_credentials totp_mail branch (res_users.py:115-136)', () => {
  test('window and timestep are one hour', () => {
    expect(TOTP_MAIL_CODE_WINDOW).toBe(3600);
  });

  test('accepts the current code and its neighbors', () => {
    expect(matchTotpMailCode(KEY, 343796, NOW)).toBe(490712);
    expect(matchTotpMailCode(KEY, 180586, NOW)).toBe(490711);
    expect(matchTotpMailCode(KEY, 107142, NOW)).toBe(490713);
  });

  test('rejects a code outside the window', () => {
    expect(matchTotpMailCode(KEY, 999999, NOW)).toBeNull();
  });

  test('the success dict', () => {
    expect(buildTotpMailAuthInfo(7)).toEqual({
      uid: 7,
      auth_method: 'totp_mail',
      mfa: 'default',
    });
  });

  test('the failure message', () => {
    expect(TOTP_MAIL_CODE_ERROR).toBe('Verification failed, please double-check the 6-digit code');
  });
});

describe('_totp_rate_limit (auth_totp res_users.py:93-118)', () => {
  test('the limits are 5 per hour', () => {
    expect(TOTP_RATE_LIMITS).toEqual({ send_email: [5, 3600], code_check: [5, 3600] });
  });

  test('allows a count below the limit', () => {
    expect(() => checkTotpRateLimit('code_check', 4)).not.toThrow();
  });

  test('refuses at the limit with the AccessDenied message', () => {
    for (const limitType of ['send_email', 'code_check'] as const) {
      try {
        checkTotpRateLimit(limitType, 5);
        throw new Error('expected a refusal');
      } catch (error) {
        expect(error).toBeInstanceOf(TotpMailError);
        expect((error as TotpMailError).code).toBe('rate-limit');
        expect((error as Error).message).toBe(TOTP_RATE_LIMIT_MESSAGES[limitType]);
      }
    }
  });
});
