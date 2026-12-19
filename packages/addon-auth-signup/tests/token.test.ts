import { describe, expect, test } from 'bun:test';

import {
  decodeSignupToken,
  DEFAULT_RESET_VALIDITY_HOURS,
  DEFAULT_SIGNUP_VALIDITY_HOURS,
  generateSignupToken,
  getLoginDate,
  matchesSignupPartner,
  partnerFromSignupToken,
  randomSignupToken,
  SIGNUP_TOKEN_ALPHABET,
  SIGNUP_TOKEN_LENGTH,
  signupTokenExpirationHours,
  signupTokenPayload,
  type SignupTokenPartner,
} from '../index';

// Source: odoo-old/addons/auth_signup/models/res_partner.py:15-203
// (Odoo 20 @ 67611077d3ee).

const SECRET = 'test-secret';
const NOW = new Date(1717200000 * 1000); // 2024-06-01T00:00:00Z
const LOGIN_DATE = new Date(1704103200 * 1000); // 2024-01-01T10:00:00Z

describe('randomSignupToken (res_partner.py:15-18)', () => {
  test('20 characters from the 62-character alphabet', () => {
    expect(SIGNUP_TOKEN_LENGTH).toBe(20);
    expect(SIGNUP_TOKEN_ALPHABET).toHaveLength(62);
    expect(randomSignupToken(() => 0)).toBe('A'.repeat(20));
    expect(randomSignupToken((max) => max - 1)).toBe('9'.repeat(20));
  });

  test('each draw indexes the alphabet', () => {
    let index = 0;
    const token = randomSignupToken(() => index++ % SIGNUP_TOKEN_ALPHABET.length);
    expect(token).toBe(SIGNUP_TOKEN_ALPHABET.slice(0, SIGNUP_TOKEN_LENGTH));
  });
});

describe('getLoginDate (res_partner.py:165-171)', () => {
  test('no login date is null', () => {
    expect(getLoginDate([])).toBeNull();
    expect(getLoginDate([null, null])).toBeNull();
  });

  test('the latest date wins, truncated to seconds', () => {
    expect(
      getLoginDate([
        new Date('2024-01-01T10:00:00.900Z'),
        new Date('2024-03-01T10:00:00.100Z'),
        null,
      ]),
    ).toBe(1709287200);
  });
});

describe('signupTokenExpirationHours (res_partner.py:173-194)', () => {
  test('defaults are 144 hours for signup and 4 for reset', () => {
    expect(DEFAULT_SIGNUP_VALIDITY_HOURS).toBe(144);
    expect(DEFAULT_RESET_VALIDITY_HOURS).toBe(4);
    expect(signupTokenExpirationHours('signup')).toBe(144);
    expect(signupTokenExpirationHours(null)).toBe(144);
    expect(signupTokenExpirationHours('reset')).toBe(4);
  });

  test('config parameters override, but zero falls back', () => {
    expect(signupTokenExpirationHours('signup', { signupValidityHours: 2 })).toBe(2);
    expect(signupTokenExpirationHours('reset', { resetValidityHours: 8 })).toBe(8);
    expect(signupTokenExpirationHours('reset', { resetValidityHours: 0 })).toBe(4);
    expect(signupTokenExpirationHours('signup', { signupValidityHours: 0 })).toBe(144);
  });

  test('an explicit expiration wins over the config', () => {
    expect(signupTokenExpirationHours('reset', { expirationHours: 1, resetValidityHours: 8 })).toBe(
      1,
    );
  });
});

describe('signupTokenPayload (res_partner.py:173-194)', () => {
  test('Odoo order: partner, user ids, login date, signup type', () => {
    const userIds = [11, 12];
    const payload = signupTokenPayload({
      partnerId: 7,
      userIds,
      loginDate: 1704103200,
      signupType: 'signup',
    });
    expect(payload).toEqual([7, [11, 12], 1704103200, 'signup']);
    expect(payload[1]).not.toBe(userIds as unknown as number[]);
  });
});

describe('generateSignupToken (res_partner.py:173-194)', () => {
  test('signup token vector matches Odoo Python', () => {
    expect(
      generateSignupToken({
        partnerId: 7,
        userIds: [11, 12],
        loginDates: [LOGIN_DATE],
        signupType: 'signup',
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(
      'AYBNYmYAAAAAf3CQQbECG1F_QLMkwyiksL43lp6_5W28wPfkswQyyg1bNywgWzExLCAxMl0sIDE3MDQxMDMyMDAsICJzaWdudXAiXQ',
    );
  });

  test('reset token vector uses the reset validity', () => {
    expect(
      generateSignupToken({
        partnerId: 7,
        userIds: [11, 12],
        loginDates: [LOGIN_DATE],
        signupType: 'reset',
        secret: SECRET,
        now: NOW,
        resetValidityHours: 8,
      }),
    ).toBe(
      'AQDVWmYAAAAAKz_iGD9hnHOJMiVMgfqwpKI3DZFjiJDN13MPmFmbB3JbNywgWzExLCAxMl0sIDE3MDQxMDMyMDAsICJyZXNldCJd',
    );
  });

  test('decodes back to the payload', () => {
    const token = generateSignupToken({
      partnerId: 7,
      userIds: [11, 12],
      loginDates: [LOGIN_DATE],
      signupType: 'signup',
      secret: SECRET,
      now: NOW,
    });
    expect(decodeSignupToken({ secret: SECRET, token, now: NOW })).toEqual([
      7,
      [11, 12],
      1704103200,
      'signup',
    ]);
  });

  test('signup tokens last 144 hours, reset tokens 4', () => {
    const signup = generateSignupToken({
      partnerId: 1,
      userIds: [],
      loginDates: [],
      signupType: 'signup',
      secret: SECRET,
      now: NOW,
    });
    expect(
      decodeSignupToken({
        secret: SECRET,
        token: signup,
        now: new Date(NOW.getTime() + 143 * 3600_000),
      }),
    ).not.toBeNull();
    expect(
      decodeSignupToken({
        secret: SECRET,
        token: signup,
        now: new Date(NOW.getTime() + 145 * 3600_000),
      }),
    ).toBeNull();

    const reset = generateSignupToken({
      partnerId: 1,
      userIds: [],
      loginDates: [],
      signupType: 'reset',
      secret: SECRET,
      now: NOW,
    });
    expect(
      decodeSignupToken({
        secret: SECRET,
        token: reset,
        now: new Date(NOW.getTime() + 3 * 3600_000),
      }),
    ).not.toBeNull();
    expect(
      decodeSignupToken({
        secret: SECRET,
        token: reset,
        now: new Date(NOW.getTime() + 5 * 3600_000),
      }),
    ).toBeNull();
  });

  test('a malformed or foreign token decodes to null', () => {
    expect(decodeSignupToken({ secret: SECRET, token: 'not-a-token', now: NOW })).toBeNull();
    expect(
      decodeSignupToken({
        secret: 'other',
        token: generateSignupToken({
          partnerId: 1,
          userIds: [],
          loginDates: [],
          signupType: 'signup',
          secret: SECRET,
          now: NOW,
        }),
        now: NOW,
      }),
    ).toBeNull();
  });
});

describe('matchesSignupPartner (res_partner.py:196-203)', () => {
  const partner: SignupTokenPartner = {
    id: 7,
    userIds: [11, 12],
    loginDates: [LOGIN_DATE],
    signupType: 'signup',
  };
  const payload = signupTokenPayload({
    partnerId: 7,
    userIds: [11, 12],
    loginDate: 1704103200,
    signupType: 'signup',
  });

  test('all four values must match', () => {
    expect(matchesSignupPartner(payload, partner)).toBe(true);
    expect(matchesSignupPartner(payload, { ...partner, id: 8 })).toBe(false);
    expect(matchesSignupPartner(payload, { ...partner, userIds: [12, 11] })).toBe(false);
    expect(matchesSignupPartner(payload, { ...partner, userIds: [11] })).toBe(false);
    expect(matchesSignupPartner(payload, { ...partner, loginDates: [] })).toBe(false);
    expect(matchesSignupPartner(payload, { ...partner, signupType: 'reset' })).toBe(false);
  });

  test('a login invalidates the token through the login date', () => {
    expect(
      matchesSignupPartner(payload, {
        ...partner,
        loginDates: [LOGIN_DATE, new Date(LOGIN_DATE.getTime() + 1000)],
      }),
    ).toBe(false);
  });
});

describe('partnerFromSignupToken (res_partner.py:196-203)', () => {
  const partner: SignupTokenPartner = {
    id: 7,
    userIds: [],
    loginDates: [],
    signupType: 'reset',
  };
  const token = generateSignupToken({
    partnerId: 7,
    userIds: [],
    loginDates: [],
    signupType: 'reset',
    secret: SECRET,
    now: NOW,
  });

  test('returns the partner when the payload matches', () => {
    expect(
      partnerFromSignupToken({ secret: SECRET, token, now: NOW, lookupPartner: () => partner }),
    ).toBe(partner);
  });

  test('returns null when the partner is gone or no longer matches', () => {
    expect(
      partnerFromSignupToken({ secret: SECRET, token, now: NOW, lookupPartner: () => null }),
    ).toBeNull();
    expect(
      partnerFromSignupToken({
        secret: SECRET,
        token,
        now: NOW,
        lookupPartner: () => ({ ...partner, signupType: null }),
      }),
    ).toBeNull();
  });

  test('returns null for an expired token', () => {
    expect(
      partnerFromSignupToken({
        secret: SECRET,
        token,
        now: new Date(NOW.getTime() + 5 * 3600_000),
        lookupPartner: () => partner,
      }),
    ).toBeNull();
  });
});
