import { describe, expect, test } from 'bun:test';

import {
  decodeSignupToken,
  getSignupAuthParam,
  matchesSignupPartner,
  retrieveSignupInfo,
} from '../index';

// Source: odoo-old/addons/auth_signup/models/res_partner.py:93-163
// (Odoo 20 @ 67611077d3ee).

const NOW = new Date(1717200000 * 1000);

describe('retrieveSignupInfo (res_partner.py:135-163)', () => {
  test('no partner means no info', () => {
    expect(retrieveSignupInfo({ db: 'db', token: 'tok', partner: null })).toBeNull();
  });

  test('an existing user contributes its login', () => {
    expect(
      retrieveSignupInfo({
        db: 'db',
        token: 'tok',
        partner: { name: 'Marc', userLogins: ['marc'], email: 'marc@example.com' },
      }),
    ).toEqual({ db: 'db', token: 'tok', name: 'Marc', login: 'marc' });
  });

  test('a partner without user contributes its email as login', () => {
    expect(
      retrieveSignupInfo({
        db: 'db',
        token: 'tok',
        partner: { name: 'Marc', userLogins: [], email: 'marc@example.com' },
      }),
    ).toEqual({
      db: 'db',
      token: 'tok',
      name: 'Marc',
      login: 'marc@example.com',
      email: 'marc@example.com',
    });
  });

  test('a missing email becomes an empty login', () => {
    expect(
      retrieveSignupInfo({
        db: 'db',
        token: 'tok',
        partner: { name: 'Marc', userLogins: [], email: null },
      }),
    ).toEqual({ db: 'db', token: 'tok', name: 'Marc', login: '', email: '' });
  });
});

describe('getSignupAuthParam (res_partner.py:93-110)', () => {
  const base = { id: 7, userIds: [], loginDates: [], signupType: null, firstUserLogin: '' };

  test('free signup gives a token to a partner without user', () => {
    const result = getSignupAuthParam({
      allowSignup: true,
      partners: [base],
      secret: 'test-secret',
      now: NOW,
    });
    const param = result[7];
    expect(param).toHaveProperty('auth_signup_token');
    const token = (param as { auth_signup_token: string }).auth_signup_token;
    const payload = decodeSignupToken({ secret: 'test-secret', token, now: NOW });
    expect(payload).toEqual([7, [], null, 'signup']);
    expect(matchesSignupPartner(payload!, { ...base, signupType: 'signup' })).toBe(true);
  });

  test('without free signup a partner without user gets nothing', () => {
    expect(
      getSignupAuthParam({ allowSignup: false, partners: [base], secret: 's', now: NOW }),
    ).toEqual({});
  });

  test('a partner with a user gets its login', () => {
    const withUser = { ...base, userIds: [11], firstUserLogin: 'marc' };
    expect(
      getSignupAuthParam({ allowSignup: false, partners: [withUser], secret: 's', now: NOW }),
    ).toEqual({ 7: { auth_login: 'marc' } });
    expect(
      getSignupAuthParam({ allowSignup: true, partners: [withUser], secret: 's', now: NOW }),
    ).toEqual({ 7: { auth_login: 'marc' } });
  });
});
