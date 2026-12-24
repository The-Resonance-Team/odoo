import { describe, expect, test } from 'bun:test';

import { resolveSubscriptionFieldName, resolveSubscriptionValue } from '../index';

// Odoo 20 source: odoo-old/addons/website_mass_mailing_sms/controllers/main.py.
// MassMailController._get_value :10-17, _get_fname :19-23.
// website_mass_mailing/controllers/main.py:37-47 supplies the super() values:
// 'email' → user email / session mass_mailing_email / None, fname 'email';
// other types → None / ''.
// Odoo's own test (tests/test_website_mass_mailing_sms.py:29-51) asserts the
// multi-company SMS opt-out host, which is resolved in mass_mailing_sms, not
// in this controller.

describe('resolveSubscriptionValue (_get_value, :10-17)', () => {
  test('super() value wins for any subscription type', () => {
    expect(
      resolveSubscriptionValue({
        baseValue: 'visitor@example.com',
        subscriptionType: 'email',
        isPublicUser: true,
        userPhone: '+32456000011',
        sessionMobile: '+32456000022',
      }),
    ).toBe('visitor@example.com');
    expect(
      resolveSubscriptionValue({
        baseValue: 'inherited-mobile',
        subscriptionType: 'mobile',
        isPublicUser: false,
        userPhone: '+32456000011',
      }),
    ).toBe('inherited-mobile');
  });

  test('logged-in user gets their partner phone for mobile', () => {
    expect(
      resolveSubscriptionValue({
        baseValue: null,
        subscriptionType: 'mobile',
        isPublicUser: false,
        userPhone: '+32456000011',
        sessionMobile: '+32456000022',
      }),
    ).toBe('+32456000011');
  });

  test('logged-in user without a phone does not fall back to session mobile', () => {
    // :13-16: the session branch is an elif of the public-user check, not of
    // the phone being empty.
    expect(
      resolveSubscriptionValue({
        baseValue: undefined,
        subscriptionType: 'mobile',
        isPublicUser: false,
        userPhone: null,
        sessionMobile: '+32456000022',
      }),
    ).toBe(null);
  });

  test('public visitor falls back to the session mobile', () => {
    expect(
      resolveSubscriptionValue({
        baseValue: null,
        subscriptionType: 'mobile',
        isPublicUser: true,
        userPhone: '+32456000011',
        sessionMobile: '+32456000022',
      }),
    ).toBe('+32456000022');
  });

  test('public visitor without a session mobile gets null', () => {
    expect(
      resolveSubscriptionValue({
        baseValue: null,
        subscriptionType: 'mobile',
        isPublicUser: true,
        sessionMobile: '',
      }),
    ).toBe(null);
  });

  test('non-mobile types return the falsy super() value unchanged', () => {
    expect(
      resolveSubscriptionValue({
        baseValue: null,
        subscriptionType: 'email',
        isPublicUser: false,
        userPhone: '+32456000011',
        sessionMobile: '+32456000022',
      }),
    ).toBe(null);
    expect(
      resolveSubscriptionValue({
        baseValue: '',
        subscriptionType: 'unknown',
        isPublicUser: true,
        sessionMobile: '+32456000022',
      }),
    ).toBe('');
  });
});

describe('resolveSubscriptionFieldName (_get_fname, :19-23)', () => {
  test('mobile fills in the empty super() field name', () => {
    expect(resolveSubscriptionFieldName('', 'mobile')).toBe('mobile');
    expect(resolveSubscriptionFieldName(null, 'mobile')).toBe('mobile');
    expect(resolveSubscriptionFieldName(undefined, 'mobile')).toBe('mobile');
  });

  test('non-empty super() field name is kept', () => {
    expect(resolveSubscriptionFieldName('email', 'email')).toBe('email');
    expect(resolveSubscriptionFieldName('mobile', 'mobile')).toBe('mobile');
  });

  test('other subscription types keep the empty super() field name', () => {
    expect(resolveSubscriptionFieldName('', 'email')).toBe('');
    expect(resolveSubscriptionFieldName('', 'unknown')).toBe('');
  });
});
