import { describe, expect, test } from 'bun:test';

import {
  OAUTH2_FETCH_LOG,
  OAUTH2_REUSE_LOG,
  buildGmailIapAccessTokenRequest,
  buildGmailTokenRequest,
  chooseAccessTokenSource,
  computeTokenExpiration,
  decideAccessToken,
  formatOauth2String,
  generateOauth2String,
  parseAccessTokenResponse,
  parseAuthorizationCodeTokenResponse,
} from '../index';

// Source: google_gmail_mixin.py:16-20, 138-263 and
// tests/test_google_gmail.py. TOKEN_EXPIRY stands for the Odoo test's
// current_token_expiry (2021-12-15 11:00:00); the test only checks the
// threshold arithmetic, so a fixed epoch is used instead of a local datetime.

const TOKEN_EXPIRY = 1639566000; // 2021-12-15 11:00:00 UTC
const SEP = '\u0001';

describe('decideAccessToken (google_gmail_mixin.py:243-247)', () => {
  const state = { accessToken: 'fake_access_token', accessTokenExpiration: TOKEN_EXPIRY };

  test('reuses a token expiring exactly at the threshold', () => {
    expect(decideAccessToken(state, TOKEN_EXPIRY - 10)).toBe('reuse');
  });

  test('fetches inside the threshold', () => {
    expect(decideAccessToken(state, TOKEN_EXPIRY - 5)).toBe('fetch');
  });

  test('fetches an expired token', () => {
    expect(decideAccessToken(state, TOKEN_EXPIRY + 1)).toBe('fetch');
  });

  test('fetches without a token or an expiration', () => {
    expect(decideAccessToken({ accessToken: null, accessTokenExpiration: TOKEN_EXPIRY }, 0)).toBe(
      'fetch',
    );
    expect(decideAccessToken({ accessToken: 'x', accessTokenExpiration: null }, 0)).toBe('fetch');
    expect(decideAccessToken({ accessToken: 'x', accessTokenExpiration: 0 }, 0)).toBe('fetch');
  });
});

describe('generateOauth2String (google_gmail_mixin.py:234-263)', () => {
  const cases = [
    {
      now: TOKEN_EXPIRY - 10,
      fetched: false,
      token: 'fake_access_token',
      log: OAUTH2_REUSE_LOG,
      minutes: 0,
    },
    {
      now: TOKEN_EXPIRY - 5,
      fetched: true,
      token: 'new-access-token',
      log: OAUTH2_FETCH_LOG,
      minutes: 60,
    },
    {
      now: TOKEN_EXPIRY + 1,
      fetched: true,
      token: 'new-access-token',
      log: OAUTH2_FETCH_LOG,
      minutes: 60,
    },
  ];

  for (const item of cases) {
    test(`at ${item.now - TOKEN_EXPIRY}s from expiry fetches=${item.fetched}`, () => {
      let calls = 0;
      const result = generateOauth2String({
        user: 'user-account',
        accessToken: 'fake_access_token',
        accessTokenExpiration: TOKEN_EXPIRY,
        now: item.now,
        fetchAccessToken: () => {
          calls += 1;
          return { accessToken: 'new-access-token', expiration: TOKEN_EXPIRY + 3601 };
        },
      });
      expect(calls).toBe(item.fetched ? 1 : 0);
      expect(result.oauth2String).toBe(
        `user=user-account${SEP}auth=Bearer ${item.token}${SEP}${SEP}`,
      );
      expect(result.accessToken).toBe(item.token);
      expect(result.fetched).toBe(item.fetched);
      expect(result.logMessage).toBe(item.log);
      expect(result.logMinutes).toBe(item.minutes);
    });
  }
});

describe('formatOauth2String', () => {
  test('is the XOAUTH2 SASL argument (google_gmail_mixin.py:263)', () => {
    expect(formatOauth2String('user-account', 'fake_access_token')).toBe(
      `user=user-account${SEP}auth=Bearer fake_access_token${SEP}${SEP}`,
    );
  });
});

describe('computeTokenExpiration', () => {
  test('is int(time.time()) + expires_in', () => {
    expect(computeTokenExpiration(1000, 3600)).toBe(4600);
  });
});

describe('buildGmailTokenRequest (google_gmail_mixin.py:171-200)', () => {
  test('posts the authorization code grant', () => {
    expect(
      buildGmailTokenRequest({
        clientId: 'id',
        clientSecret: 'secret',
        grantType: 'authorization_code',
        baseUrl: 'https://example.com',
        code: 'the-code',
      }),
    ).toEqual({
      url: 'https://oauth2.googleapis.com/token',
      data: {
        client_id: 'id',
        client_secret: 'secret',
        grant_type: 'authorization_code',
        redirect_uri: 'https://example.com/google_gmail/confirm',
        code: 'the-code',
      },
      timeout: 5,
    });
  });

  test('posts the refresh token grant', () => {
    expect(
      buildGmailTokenRequest({
        clientId: 'id',
        clientSecret: 'secret',
        grantType: 'refresh_token',
        baseUrl: 'https://example.com',
        refreshToken: 'refresh',
      }).data,
    ).toEqual({
      client_id: 'id',
      client_secret: 'secret',
      grant_type: 'refresh_token',
      redirect_uri: 'https://example.com/google_gmail/confirm',
      refresh_token: 'refresh',
    });
  });
});

describe('chooseAccessTokenSource (google_gmail_mixin.py:158-163)', () => {
  test('uses IAP when either client credential is missing', () => {
    expect(chooseAccessTokenSource('id', 'secret')).toBe('oauth');
    expect(chooseAccessTokenSource('id', null)).toBe('iap');
    expect(chooseAccessTokenSource(null, 'secret')).toBe('iap');
    expect(chooseAccessTokenSource('', '')).toBe('iap');
  });
});

describe('token response parsing (google_gmail_mixin.py:146-149, 166-168)', () => {
  test('keeps the refresh token, access token and expiration', () => {
    expect(
      parseAuthorizationCodeTokenResponse(
        { refresh_token: 'refresh', access_token: 'access', expires_in: 3600 },
        1000,
      ),
    ).toEqual({ refreshToken: 'refresh', accessToken: 'access', accessTokenExpiration: 4600 });
  });

  test('maps absent keys to null', () => {
    expect(parseAuthorizationCodeTokenResponse({}, 1000)).toEqual({
      refreshToken: null,
      accessToken: null,
      accessTokenExpiration: null,
    });
    expect(parseAccessTokenResponse({ access_token: 'access' }, 1000)).toEqual({
      accessToken: 'access',
      accessTokenExpiration: null,
    });
  });
});

describe('buildGmailIapAccessTokenRequest (google_gmail_mixin.py:202-229)', () => {
  test('uses the default IAP endpoint', () => {
    expect(
      buildGmailIapAccessTokenRequest({ refreshToken: 'refresh', databaseUuid: 'uuid' }),
    ).toEqual({
      url: 'https://gmail.api.odoo.com/api/mail_oauth/1/gmail_access_token',
      params: { refresh_token: 'refresh', db_uuid: 'uuid' },
      timeout: 5,
    });
  });

  test('uses the configured endpoint when set', () => {
    expect(
      buildGmailIapAccessTokenRequest({
        endpoint: 'https://iap.example.com',
        refreshToken: 'refresh',
        databaseUuid: 'uuid',
      }).url,
    ).toBe('https://iap.example.com/api/mail_oauth/1/gmail_access_token');
  });
});
