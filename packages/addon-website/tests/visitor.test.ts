import { describe, expect, test } from 'bun:test';

import {
  checkForMessageComposer,
  computePartnerId,
  computeTimeStatistics,
  getAccessToken,
  getVisitorTimezone,
  inactiveVisitorsDomain,
  prepareMessageComposerContext,
  pythonRepr,
  shouldIncrementVisitCount,
} from '../index';

// Odoo 20 source: addons/website/models/website_visitor.py.

describe('pythonRepr', () => {
  test('strings use the quote that needs the fewer escapes, like Python repr', () => {
    expect(pythonRepr('abc')).toBe("'abc'");
    expect(pythonRepr("it's")).toBe('"it\'s"'.replace('\\', ''));
    expect(pythonRepr('a\'b"c')).toBe("'a\\'b\"c'");
    expect(pythonRepr(null)).toBe('None');
    expect(pythonRepr('a\nb')).toBe("'a\\nb'");
  });
});

describe('getAccessToken (website_visitor.py:34-56)', () => {
  test('a logged-in user is identified by its partner id', () => {
    expect(
      getAccessToken({
        isPublicUser: false,
        partnerId: 42,
        remoteAddr: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        sessionSid: 'session-1',
      }),
    ).toBe(42);
  });

  test('a public visitor gets a 32-char sha1 of (remote address, user agent, session id)', () => {
    expect(
      getAccessToken({
        isPublicUser: true,
        partnerId: 42,
        remoteAddr: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
        sessionSid: 'session-1',
      }),
    ).toBe('1356977a314d43576eec3b126206d7fb');
  });

  test('the token is stable and 32 chars long', () => {
    const token = getAccessToken({
      isPublicUser: true,
      partnerId: 42,
      remoteAddr: null,
      userAgent: null,
      sessionSid: 'sid',
    });
    expect(typeof token).toBe('string');
    expect((token as string).length).toBe(32);
  });
});

describe('computePartnerId (website_visitor.py:92-103)', () => {
  test('a 32-char token is anonymous, a numeric one is a partner', () => {
    expect(computePartnerId('1356977a314d43576eec3b126206d7fb')).toBeNull();
    expect(computePartnerId('42')).toBe(42);
  });
});

describe('computeTimeStatistics (website_visitor.py:181-184)', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  const formatTimeAgo = (elapsedMs: number) => `${elapsedMs / 60000} minutes ago`;

  test('connected when the last page view is less than five minutes old', () => {
    expect(
      computeTimeStatistics({
        lastConnection: new Date('2026-01-01T11:58:00Z'),
        now,
        formatTimeAgo,
      }),
    ).toEqual({ timeSinceLastAction: '2 minutes ago', isConnected: true });
  });

  test('disconnected after five minutes', () => {
    expect(
      computeTimeStatistics({
        lastConnection: new Date('2026-01-01T11:50:00Z'),
        now,
        formatTimeAgo,
      }),
    ).toEqual({ timeSinceLastAction: '10 minutes ago', isConnected: false });
  });
});

describe('inactiveVisitorsDomain (website_visitor.py:336-347)', () => {
  const now = new Date('2026-03-01T00:00:00Z');

  test('visitors without partner and inactive for the configured days', () => {
    expect(inactiveVisitorsDomain({ liveDays: 10, now })).toEqual({
      lastConnectionBefore: new Date('2026-02-19T00:00:00Z'),
      partnerIdIsFalse: true,
    });
  });

  test('60 days by default, also when the parameter is 0', () => {
    const expected = new Date('2025-12-31T00:00:00Z');
    expect(inactiveVisitorsDomain({ liveDays: null, now }).lastConnectionBefore).toEqual(expected);
    expect(inactiveVisitorsDomain({ liveDays: 0, now }).lastConnectionBefore).toEqual(expected);
  });
});

describe('getVisitorTimezone (website_visitor.py:375-382)', () => {
  const validTimezones = new Set(['Europe/Paris', 'America/New_York']);

  test('a valid cookie timezone wins', () => {
    expect(
      getVisitorTimezone({
        cookieTimezone: 'Europe/Paris',
        validTimezones,
        isPublicUser: false,
        userTimezone: 'America/New_York',
      }),
    ).toBe('Europe/Paris');
  });

  test('an invalid cookie falls back to the user timezone only when logged in', () => {
    expect(
      getVisitorTimezone({
        cookieTimezone: 'Invalid/Zone',
        validTimezones,
        isPublicUser: false,
        userTimezone: 'America/New_York',
      }),
    ).toBe('America/New_York');
    expect(
      getVisitorTimezone({
        cookieTimezone: 'Invalid/Zone',
        validTimezones,
        isPublicUser: true,
        userTimezone: 'America/New_York',
      }),
    ).toBeNull();
  });
});

describe('shouldIncrementVisitCount (website_visitor.py:361-373)', () => {
  const now = new Date('2026-01-01T12:00:00Z');

  test('a new visit after more than eight hours', () => {
    expect(shouldIncrementVisitCount(new Date('2026-01-01T03:59:00Z'), now)).toBe(true);
  });

  test('no new visit within eight hours, the boundary excluded', () => {
    expect(shouldIncrementVisitCount(new Date('2026-01-01T05:00:00Z'), now)).toBe(false);
    expect(shouldIncrementVisitCount(new Date('2026-01-01T04:00:01Z'), now)).toBe(false);
  });
});

describe('message composer (website_visitor.py:186-197)', () => {
  test('the composer needs a partner email', () => {
    expect(checkForMessageComposer('a@example.com')).toBe(true);
    expect(checkForMessageComposer(false)).toBe(false);
    expect(checkForMessageComposer('')).toBe(false);
  });

  test('the context targets the partner', () => {
    expect(prepareMessageComposerContext(7)).toEqual({
      default_model: 'res.partner',
      default_res_ids: [7],
      default_partner_ids: [7],
    });
  });
});
