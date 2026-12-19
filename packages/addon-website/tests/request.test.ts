import { describe, expect, test } from 'bun:test';

import {
  getCurrentWebsiteId,
  getDefaultLang,
  getPublicUserForAuth,
  isAllowedCookie,
  isPublicUser,
} from '../index';

// Odoo 20 source: addons/website/models/ir_http.py.

describe('getCurrentWebsiteId (ir_http.py:185-203)', () => {
  test('the forced session website wins when it exists', () => {
    expect(
      getCurrentWebsiteId({ forcedWebsiteId: 2, contextWebsiteId: 3, allWebsiteIds: [1, 2, 3] }),
    ).toEqual({ websiteId: 2, dropForcedWebsite: false });
  });

  test('an unknown forced website is dropped and the context website used', () => {
    expect(
      getCurrentWebsiteId({ forcedWebsiteId: 9, contextWebsiteId: 3, allWebsiteIds: [1, 2, 3] }),
    ).toEqual({ websiteId: 3, dropForcedWebsite: true });
    expect(
      getCurrentWebsiteId({ forcedWebsiteId: 9, contextWebsiteId: null, allWebsiteIds: [1] }),
    ).toEqual({
      websiteId: null,
      dropForcedWebsite: true,
    });
  });

  test('the context website is used when valid', () => {
    expect(
      getCurrentWebsiteId({ forcedWebsiteId: null, contextWebsiteId: 3, allWebsiteIds: [1, 3] }),
    ).toEqual({ websiteId: 3, dropForcedWebsite: false });
    expect(
      getCurrentWebsiteId({ forcedWebsiteId: null, contextWebsiteId: 9, allWebsiteIds: [1, 3] }),
    ).toEqual({ websiteId: null, dropForcedWebsite: false });
  });
});

describe('getPublicUserForAuth (ir_http.py:170-182)', () => {
  test('a logged-in session keeps its user', () => {
    expect(
      getPublicUserForAuth({ sessionUid: 7, websitePublicUserId: 3, defaultPublicUserId: 1 }),
    ).toEqual({
      userId: 7,
      usedWebsiteUser: false,
    });
  });

  test('the website public user replaces the default, which is the fallback', () => {
    expect(
      getPublicUserForAuth({ sessionUid: null, websitePublicUserId: 3, defaultPublicUserId: 1 }),
    ).toEqual({
      userId: 3,
      usedWebsiteUser: true,
    });
    expect(
      getPublicUserForAuth({ sessionUid: null, websitePublicUserId: null, defaultPublicUserId: 1 }),
    ).toEqual({
      userId: 1,
      usedWebsiteUser: false,
    });
  });
});

describe('getDefaultLang (ir_http.py:274-279)', () => {
  test('the website default language wins, with a base fallback', () => {
    expect(getDefaultLang({ websiteDefaultLangCode: 'fr_FR', fallbackLangCode: 'en_US' })).toBe(
      'fr_FR',
    );
    expect(getDefaultLang({ websiteDefaultLangCode: null, fallbackLangCode: 'en_US' })).toBe(
      'en_US',
    );
  });
});

describe('isAllowedCookie (ir_http.py:427-447)', () => {
  test('a base refusal or another cookie type is passed through', () => {
    expect(
      isAllowedCookie({
        baseResult: false,
        cookieType: 'optional',
        cookiesBar: true,
        acceptedCookieTypes: {},
      }),
    ).toEqual({
      allowed: false,
    });
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'required',
        cookiesBar: true,
        acceptedCookieTypes: {},
      }),
    ).toEqual({
      allowed: true,
    });
  });

  test('optional cookies are always allowed without a cookies bar', () => {
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'optional',
        cookiesBar: false,
        acceptedCookieTypes: null,
      }),
    ).toEqual({
      allowed: true,
    });
  });

  test('the optional entry of the cookie decides', () => {
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'optional',
        cookiesBar: true,
        acceptedCookieTypes: { optional: true },
      }),
    ).toEqual({ allowed: true });
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'optional',
        cookiesBar: true,
        acceptedCookieTypes: { optional: false },
      }),
    ).toEqual({ allowed: false });
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'optional',
        cookiesBar: true,
        acceptedCookieTypes: {},
      }),
    ).toEqual({ allowed: false });
  });

  test('a legacy non-dict cookie is cleared', () => {
    expect(
      isAllowedCookie({
        baseResult: true,
        cookieType: 'optional',
        cookiesBar: true,
        acceptedCookieTypes: 'true',
      }),
    ).toEqual({ allowed: false, clearCookie: true });
  });
});

describe('isPublicUser (website.py:1599-1601)', () => {
  test('the visitor is the website public user', () => {
    expect(isPublicUser(7, 7)).toBe(true);
    expect(isPublicUser(7, 8)).toBe(false);
  });
});
