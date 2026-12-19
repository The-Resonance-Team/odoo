import { describe, expect, test } from 'bun:test';

import {
  adjustLoginRedirect,
  buildOAuthCredential,
  loginRedirectTarget,
  oauthLoginErrorMessage,
  resolveSignupTimezone,
  signinErrorUrl,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/controllers/main.py:63-158.

describe('loginRedirectTarget (main.py:66-68)', () => {
  test('a GET with a session user and a redirect goes there', () => {
    expect(
      loginRedirectTarget({
        method: 'GET',
        sessionUid: 3,
        redirect: '/odoo',
      }),
    ).toBe('/odoo');
  });

  test('other methods, no user or no redirect do not', () => {
    expect(loginRedirectTarget({ method: 'POST', sessionUid: 3, redirect: '/odoo' })).toBeNull();
    expect(loginRedirectTarget({ method: 'GET', sessionUid: null, redirect: '/odoo' })).toBeNull();
    expect(loginRedirectTarget({ method: 'GET', sessionUid: 3, redirect: null })).toBeNull();
  });
});

describe('oauthLoginErrorMessage (main.py:73-85)', () => {
  test('maps the three oauth_error codes', () => {
    expect(oauthLoginErrorMessage('1')).toBe('Sign up is not allowed on this database.');
    expect(oauthLoginErrorMessage('2')).toBe('Access Denied');
    expect(oauthLoginErrorMessage('3')).toBe(
      'You do not have access to this database or your invitation has expired. Please ask for an invitation and be sure to follow the link in your invitation email.',
    );
  });

  test('any other code shows nothing', () => {
    expect(oauthLoginErrorMessage(undefined)).toBeNull();
    expect(oauthLoginErrorMessage('4')).toBeNull();
    expect(oauthLoginErrorMessage('')).toBeNull();
  });
});

describe('resolveSignupTimezone (main.py:111-116)', () => {
  const timezones = new Set(['Europe/Brussels', 'UTC']);

  test('a valid known zone is forwarded', () => {
    expect(resolveSignupTimezone('Europe/Brussels', timezones)).toBe('Europe/Brussels');
  });

  test('an invalid or unknown zone is dropped', () => {
    expect(resolveSignupTimezone('Not/AZone', timezones)).toBeNull();
    expect(resolveSignupTimezone('America/New_York', timezones)).toBeNull();
    expect(resolveSignupTimezone(undefined, timezones)).toBeNull();
  });
});

describe('signinErrorUrl (main.py:143-154)', () => {
  test('maps the three error fallbacks', () => {
    expect(signinErrorUrl('attribute')).toBe('/web/login?oauth_error=1');
    expect(signinErrorUrl('access-denied')).toBe('/web/login?oauth_error=3');
    expect(signinErrorUrl('other')).toBe('/web/login?oauth_error=2');
  });
});

describe('adjustLoginRedirect (main.py:139-141)', () => {
  test('/web becomes / for a non-internal user', () => {
    expect(adjustLoginRedirect('http://localhost:8069/web', false)).toBe('/');
    expect(adjustLoginRedirect('/web?x=1', false)).toBe('/');
  });

  test('other paths and internal users are kept', () => {
    expect(adjustLoginRedirect('/odoo', false)).toBe('/odoo');
    expect(adjustLoginRedirect('/web', true)).toBe('/web');
  });
});

describe('buildOAuthCredential (main.py:134)', () => {
  test('builds the oauth_token credential', () => {
    expect(buildOAuthCredential('alice', 'tok')).toEqual({
      login: 'alice',
      token: 'tok',
      type: 'oauth_token',
    });
    expect(buildOAuthCredential('alice', null)).toEqual({
      login: 'alice',
      token: null,
      type: 'oauth_token',
    });
  });
});
