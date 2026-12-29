import { describe, expect, test } from 'bun:test';

import {
  OAUTH2_FETCH_LOG,
  OAUTH2_REUSE_LOG,
  buildOutlookIapAccessTokenRequest,
  buildOutlookScope,
  buildOutlookTokenRequest,
  chooseAccessTokenSource,
  computeTokenExpiration,
  decideAccessToken,
  formatOauth2String,
  generateOauth2String,
  parseAccessTokenResponse,
  parseAuthorizationCodeTokenResponse,
  resolveMicrosoftEndpoint,
} from '../index';

// Source: microsoft_outlook_mixin.py:22-23, 139-258.

const TOKEN_EXPIRY = 1639566000;
const SEP = '\u0001';

describe('decideAccessToken (microsoft_outlook_mixin.py:241-245)', () => {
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
  test('fetches without a token or expiration', () => {
    expect(decideAccessToken({ accessToken: null, accessTokenExpiration: TOKEN_EXPIRY }, 0)).toBe(
      'fetch',
    );
    expect(decideAccessToken({ accessToken: 'x', accessTokenExpiration: null }, 0)).toBe('fetch');
  });
});

describe('generateOauth2String (microsoft_outlook_mixin.py:235-258)', () => {
  test('reuses a valid token', () => {
    const result = generateOauth2String({
      user: 'user@example.com',
      accessToken: 'fake_access_token',
      accessTokenExpiration: TOKEN_EXPIRY,
      refreshToken: 'refresh',
      now: TOKEN_EXPIRY - 10,
      fetchAccessToken: () => ({
        refreshToken: 'r2',
        accessToken: 'new',
        expiration: TOKEN_EXPIRY + 3601,
        idToken: 'id',
      }),
    });
    expect(result.fetched).toBe(false);
    expect(result.oauth2String).toBe(
      `user=user@example.com${SEP}auth=Bearer fake_access_token${SEP}${SEP}`,
    );
    expect(result.logMessage).toBe(OAUTH2_REUSE_LOG);
    expect(result.logMinutes).toBe(0);
  });

  test('fetches and returns refreshed tokens', () => {
    const result = generateOauth2String({
      user: 'user@example.com',
      accessToken: 'fake_access_token',
      accessTokenExpiration: TOKEN_EXPIRY,
      refreshToken: 'refresh',
      now: TOKEN_EXPIRY - 5,
      fetchAccessToken: () => ({
        refreshToken: 'r2',
        accessToken: 'new',
        expiration: TOKEN_EXPIRY + 3601,
        idToken: 'idtok',
      }),
    });
    expect(result.fetched).toBe(true);
    expect(result.accessToken).toBe('new');
    expect(result.refreshToken).toBe('r2');
    expect(result.idToken).toBe('idtok');
    expect(result.oauth2String).toBe(`user=user@example.com${SEP}auth=Bearer new${SEP}${SEP}`);
    expect(result.logMessage).toBe(OAUTH2_FETCH_LOG);
    expect(result.logMinutes).toBe(60);
  });

  test('reports missing refresh token when fetch is needed', () => {
    const result = generateOauth2String({
      user: 'user@example.com',
      accessToken: null,
      accessTokenExpiration: null,
      refreshToken: null,
      now: 0,
      fetchAccessToken: () => ({ refreshToken: null, accessToken: 'x', expiration: 1 }),
    });
    expect(result.missingRefreshToken).toBe(true);
    expect(result.oauth2String).toBe('');
  });
});

describe('formatOauth2String', () => {
  test('is the XOAUTH2 SASL argument (microsoft_outlook_mixin.py:258)', () => {
    expect(formatOauth2String('user@example.com', 'token')).toBe(
      `user=user@example.com${SEP}auth=Bearer token${SEP}${SEP}`,
    );
  });
});

describe('computeTokenExpiration', () => {
  test('is int(time.time()) + expires_in', () => {
    expect(computeTokenExpiration(1000, 3600)).toBe(4600);
  });
});

describe('buildOutlookScope', () => {
  test('prefixes common scopes to the model scope', () => {
    expect(buildOutlookScope('https://outlook.office.com/SMTP.Send')).toBe(
      'openid email offline_access https://outlook.office.com/User.read https://outlook.office.com/SMTP.Send',
    );
  });
});

describe('buildOutlookTokenRequest (microsoft_outlook_mixin.py:154-200)', () => {
  test('posts the authorization code grant', () => {
    expect(
      buildOutlookTokenRequest({
        microsoftEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/',
        clientId: 'id',
        clientSecret: 'secret',
        grantType: 'authorization_code',
        baseUrl: 'https://example.com',
        outlookScope: 'https://outlook.office.com/SMTP.Send',
        code: 'the-code',
      }),
    ).toEqual({
      url: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
      data: {
        client_id: 'id',
        client_secret: 'secret',
        scope:
          'openid email offline_access https://outlook.office.com/User.read https://outlook.office.com/SMTP.Send',
        redirect_uri: 'https://example.com/microsoft_outlook/confirm',
        grant_type: 'authorization_code',
        code: 'the-code',
      },
      timeout: 5,
    });
  });

  test('posts the refresh token grant', () => {
    const req = buildOutlookTokenRequest({
      microsoftEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/',
      clientId: 'id',
      clientSecret: 'secret',
      grantType: 'refresh_token',
      baseUrl: 'https://example.com',
      outlookScope: 'https://outlook.office.com/IMAP.AccessAsUser.All',
      refreshToken: 'refresh',
    });
    expect(req.data.grant_type).toBe('refresh_token');
    expect(req.data.refresh_token).toBe('refresh');
    expect(req.data.scope).toContain('IMAP.AccessAsUser.All');
  });
});

describe('chooseAccessTokenSource (microsoft_outlook_mixin.py:160-173)', () => {
  test('uses IAP when either client credential is missing', () => {
    expect(chooseAccessTokenSource('id', 'secret')).toBe('oauth');
    expect(chooseAccessTokenSource('id', null)).toBe('iap');
    expect(chooseAccessTokenSource(null, 'secret')).toBe('iap');
    expect(chooseAccessTokenSource('', '')).toBe('iap');
  });
});

describe('token response parsing', () => {
  test('parseAuthorizationCodeTokenResponse keeps refresh/access/expiration', () => {
    expect(
      parseAuthorizationCodeTokenResponse(
        { refresh_token: 'refresh', access_token: 'access', expires_in: 3600 },
        1000,
      ),
    ).toEqual({
      refreshToken: 'refresh',
      accessToken: 'access',
      accessTokenExpiration: 4600,
    });
  });

  test('parseAccessTokenResponse keeps id_token too', () => {
    expect(
      parseAccessTokenResponse(
        { refresh_token: 'r', access_token: 'a', id_token: 'id', expires_in: '3600' },
        1000,
      ),
    ).toEqual({
      refreshToken: 'r',
      accessToken: 'a',
      idToken: 'id',
      accessTokenExpiration: 4600,
    });
  });

  test('maps absent keys to null', () => {
    expect(parseAuthorizationCodeTokenResponse({}, 1000)).toEqual({
      refreshToken: null,
      accessToken: null,
      accessTokenExpiration: null,
    });
    expect(parseAccessTokenResponse({}, 1000)).toEqual({
      refreshToken: null,
      accessToken: null,
      idToken: null,
      accessTokenExpiration: null,
    });
  });
});

describe('buildOutlookIapAccessTokenRequest (microsoft_outlook_mixin.py:202-230)', () => {
  test('uses the default IAP endpoint', () => {
    expect(
      buildOutlookIapAccessTokenRequest({ refreshToken: 'refresh', databaseUuid: 'uuid' }),
    ).toEqual({
      url: 'https://outlook.api.odoo.com/api/mail_oauth/1/outlook_access_token',
      params: { refresh_token: 'refresh', db_uuid: 'uuid' },
      timeout: 5,
    });
  });
  test('uses the configured endpoint when set', () => {
    expect(
      buildOutlookIapAccessTokenRequest({
        endpoint: 'https://iap.example.com',
        refreshToken: 'refresh',
        databaseUuid: 'uuid',
      }).url,
    ).toBe('https://iap.example.com/api/mail_oauth/1/outlook_access_token');
  });
});

describe('resolveMicrosoftEndpoint', () => {
  test('defaults to the common Microsoft endpoint', () => {
    expect(resolveMicrosoftEndpoint(null)).toBe(
      'https://login.microsoftonline.com/common/oauth2/v2.0/',
    );
    expect(resolveMicrosoftEndpoint('https://custom/')).toBe('https://custom/');
  });
});
