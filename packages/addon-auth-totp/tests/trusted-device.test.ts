import { describe, expect, test } from 'bun:test';

import {
  TRUSTED_DEVICE_AGE_DAYS,
  TRUSTED_DEVICE_COOKIE,
  buildTrustedDeviceName,
  checkDeviceCredentialsForUid,
  getTrustedDeviceAgeSeconds,
  isTrustedDeviceLogin,
  trustedDeviceCookieOptions,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/controllers/home.py:12-13,22-85
// and odoo-old/addons/auth_totp/models/auth_totp.py:26-38

describe('constants (home.py:12-13)', () => {
  test('cookie name and default age', () => {
    expect(TRUSTED_DEVICE_COOKIE).toBe('td_id');
    expect(TRUSTED_DEVICE_AGE_DAYS).toBe(90);
  });
});

describe('getTrustedDeviceAgeSeconds (auth_totp.py:31-38)', () => {
  test('missing or non-positive values fall back to ninety days', () => {
    expect(getTrustedDeviceAgeSeconds()).toBe(90 * 86400);
    expect(getTrustedDeviceAgeSeconds(null)).toBe(90 * 86400);
    expect(getTrustedDeviceAgeSeconds(0)).toBe(90 * 86400);
    expect(getTrustedDeviceAgeSeconds(-3)).toBe(90 * 86400);
  });

  test('a positive value is used as days', () => {
    expect(getTrustedDeviceAgeSeconds(30)).toBe(30 * 86400);
    expect(getTrustedDeviceAgeSeconds(1)).toBe(86400);
  });
});

describe('checkDeviceCredentialsForUid (auth_totp.py:26-29)', () => {
  test('the key must resolve to the same user', () => {
    const check = (scope: string, key: string) => (scope === 'browser' && key === 'k' ? 5 : null);
    expect(
      checkDeviceCredentialsForUid({ uid: 5, scope: 'browser', key: 'k', checkCredentials: check }),
    ).toBe(true);
    expect(
      checkDeviceCredentialsForUid({ uid: 6, scope: 'browser', key: 'k', checkCredentials: check }),
    ).toBe(false);
    expect(
      checkDeviceCredentialsForUid({ uid: 5, scope: 'browser', key: 'x', checkCredentials: check }),
    ).toBe(false);
  });

  test('a missing uid is an error', () => {
    expect(() =>
      checkDeviceCredentialsForUid({
        uid: 0,
        scope: 'browser',
        key: 'k',
        checkCredentials: () => 0,
      }),
    ).toThrow('uid is required');
  });
});

describe('buildTrustedDeviceName (home.py:61-68)', () => {
  test('browser on platform, capitalized like Python', () => {
    expect(buildTrustedDeviceName({ browser: 'chrome', platform: 'linux' })).toBe(
      'Chrome on Linux',
    );
    // str.capitalize lower-cases the rest.
    expect(buildTrustedDeviceName({ browser: 'FIREFOX', platform: 'Mac OS X' })).toBe(
      'Firefox on Mac os x',
    );
  });

  test('the GeoIP city and country are appended when a city is known', () => {
    expect(
      buildTrustedDeviceName({
        browser: 'safari',
        platform: 'macos',
        city: 'Brussels',
        countryName: 'Belgium',
      }),
    ).toBe('Safari on Macos (Brussels, Belgium)');
    expect(buildTrustedDeviceName({ browser: 'safari', platform: 'macos', city: null })).toBe(
      'Safari on Macos',
    );
  });
});

describe('trustedDeviceCookieOptions (home.py:76-82)', () => {
  test('max age in seconds, HttpOnly and SameSite=Lax', () => {
    expect(trustedDeviceCookieOptions(2592000)).toEqual({
      maxAge: 2592000,
      httpOnly: true,
      sameSite: 'Lax',
    });
  });
});

describe('isTrustedDeviceLogin (home.py:31-42)', () => {
  const check = (scope: string, key: string) => (scope === 'browser' && key === 'k' ? 5 : null);

  test('a GET with a matching cookie logs in', () => {
    expect(
      isTrustedDeviceLogin({ method: 'GET', cookieKey: 'k', uid: 5, checkCredentials: check }),
    ).toBe(true);
  });

  test('no cookie, another method or another user does not', () => {
    expect(
      isTrustedDeviceLogin({ method: 'GET', cookieKey: null, uid: 5, checkCredentials: check }),
    ).toBe(false);
    expect(
      isTrustedDeviceLogin({ method: 'POST', cookieKey: 'k', uid: 5, checkCredentials: check }),
    ).toBe(false);
    expect(
      isTrustedDeviceLogin({ method: 'GET', cookieKey: 'k', uid: 6, checkCredentials: check }),
    ).toBe(false);
  });
});
