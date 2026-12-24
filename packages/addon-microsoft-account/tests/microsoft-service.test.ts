import { describe, expect, test } from 'bun:test';

import {
  CALENDAR_SCOPE,
  DEFAULT_MICROSOFT_AUTH_ENDPOINT,
  DEFAULT_MICROSOFT_GRAPH_ENDPOINT,
  DEFAULT_MICROSOFT_TOKEN_ENDPOINT,
  MICROSOFT_REQUEST_TIMEOUT_SECONDS,
  MICROSOFT_TOKEN_EXCHANGE_ERROR_MESSAGE,
  RESOURCE_NOT_FOUND_STATUSES,
  buildAuthorizeUri,
  classifyMicrosoftRequestMethod,
  computeAskTime,
  computeAuthorizeParams,
  computeAuthorizeState,
  computeMicrosoftClientIdKey,
  computeMicrosoftClientSecretKey,
  computeMicrosoftResponsePayload,
  computeRefreshTokenRequest,
  computeTokenExchangeRequest,
  encodeAuthorizeState,
  isAllowedMicrosoftRequestUrl,
  isResourceNotFoundStatus,
  parseMicrosoftDateHeader,
  parseRefreshTokenResponse,
  parseTokenExchangeResponse,
  resolveAuthEndpoint,
  resolveTokenEndpoint,
} from '../index';

// Every case names the Odoo 20 method and line range it covers in
// addons/microsoft_account/models/microsoft_service.py (pinned 67611077d3ee).

describe('constants (:15-21, :48-49, :132)', () => {
  test('the endpoints, timeout and scope match the source', () => {
    expect(DEFAULT_MICROSOFT_AUTH_ENDPOINT).toBe(
      'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    );
    expect(DEFAULT_MICROSOFT_TOKEN_ENDPOINT).toBe(
      'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    );
    expect(DEFAULT_MICROSOFT_GRAPH_ENDPOINT).toBe('https://graph.microsoft.com');
    expect(MICROSOFT_REQUEST_TIMEOUT_SECONDS).toBe(20);
    expect(RESOURCE_NOT_FOUND_STATUSES).toEqual([204, 404]);
    expect(CALENDAR_SCOPE).toBe(
      'offline_access openid profile email User.Read Calendars.ReadWrite',
    );
    expect(MICROSOFT_TOKEN_EXCHANGE_ERROR_MESSAGE).toBe(
      'Something went wrong during your token generation. Maybe your Authorization Code is invalid',
    );
  });
});

describe('client id and secret keys (:24-36, :43-46)', () => {
  test('the service name is interpolated into the parameter key', () => {
    expect(computeMicrosoftClientIdKey('calendar')).toBe('microsoft_calendar_client_id');
    expect(computeMicrosoftClientSecretKey('calendar')).toBe('microsoft_calendar_client_secret');
    expect(computeMicrosoftClientIdKey('')).toBe('microsoft__client_id');
  });
});

describe('endpoint resolution (:51-57)', () => {
  test('an empty or missing parameter falls back to the default', () => {
    expect(resolveAuthEndpoint('')).toBe(DEFAULT_MICROSOFT_AUTH_ENDPOINT);
    expect(resolveAuthEndpoint(null)).toBe(DEFAULT_MICROSOFT_AUTH_ENDPOINT);
    expect(resolveAuthEndpoint(undefined)).toBe(DEFAULT_MICROSOFT_AUTH_ENDPOINT);
    expect(resolveTokenEndpoint('')).toBe(DEFAULT_MICROSOFT_TOKEN_ENDPOINT);
    expect(resolveTokenEndpoint(null)).toBe(DEFAULT_MICROSOFT_TOKEN_ENDPOINT);
  });

  test('a configured endpoint wins', () => {
    expect(resolveAuthEndpoint('https://auth.example/authorize')).toBe(
      'https://auth.example/authorize',
    );
    expect(resolveTokenEndpoint('https://auth.example/token')).toBe('https://auth.example/token');
  });
});

describe('authorize URI (:85-106)', () => {
  test('the state carries database, service, from url and database uuid', () => {
    expect(
      computeAuthorizeState({
        databaseName: 'db1',
        service: 'calendar',
        fromUrl: '/web',
        databaseUuid: 'uuid-1',
      }),
    ).toEqual({ d: 'db1', s: 'calendar', f: '/web', u: 'uuid-1' });
  });

  test('the state serializes as JSON with keys in source order', () => {
    const encoded = encodeAuthorizeState({ d: 'db1', s: 'calendar', f: '/web', u: 'uuid-1' });
    expect(encoded).toBe('{"d":"db1","s":"calendar","f":"/web","u":"uuid-1"}');
    expect(JSON.parse(encoded)).toEqual({ d: 'db1', s: 'calendar', f: '/web', u: 'uuid-1' });
  });

  test('the parameters are the OAuth authorize mapping', () => {
    expect(
      computeAuthorizeParams({
        clientId: 'client-1',
        state: { d: 'd', s: 's', f: 'f', u: 'u' },
        scope: 'a b',
        redirectUri: 'https://r/x',
        prompt: 'consent',
      }),
    ).toEqual({
      response_type: 'code',
      client_id: 'client-1',
      state: '{"d":"d","s":"s","f":"f","u":"u"}',
      scope: 'a b',
      redirect_uri: 'https://r/x',
      access_type: 'offline',
      prompt: 'consent',
    });
  });

  test('the URI joins the endpoint and the url-encoded parameters', () => {
    expect(
      buildAuthorizeUri(
        'https://login.example/authorize',
        computeAuthorizeParams({
          clientId: 'c',
          state: { d: 'd', s: 's', f: 'f', u: 'u' },
          scope: 'a b',
          redirectUri: 'https://r/x',
          prompt: 'p',
        }),
      ),
    ).toBe(
      'https://login.example/authorize?response_type=code&client_id=c&state=%7B%22d%22%3A%22d%22%2C%22s%22%3A%22s%22%2C%22f%22%3A%22f%22%2C%22u%22%3A%22u%22%7D&scope=a+b&redirect_uri=https%3A%2F%2Fr%2Fx&access_type=offline&prompt=p',
    );
  });

  test('url encoding is quote_plus: space is +, ~ stays, !*() are escaped', () => {
    expect(buildAuthorizeUri('https://e', { q: "a b!*()'~" })).toBe(
      'https://e?q=a+b%21%2A%28%29%27~',
    );
  });
});

describe('token requests and answers (:59-83, :108-133)', () => {
  test('the refresh request is a form post', () => {
    expect(
      computeRefreshTokenRequest({
        refreshToken: 'rt',
        clientId: 'id',
        clientSecret: 'secret',
      }),
    ).toEqual({
      headers: { 'Content-type': 'application/x-www-form-urlencoded' },
      data: {
        client_id: 'id',
        client_secret: 'secret',
        grant_type: 'refresh_token',
        refresh_token: 'rt',
      },
    });
  });

  test('the exchange request uses the calendar scope by default', () => {
    expect(
      computeTokenExchangeRequest({
        authorizeCode: 'code',
        clientId: 'id',
        clientSecret: 'secret',
        redirectUri: 'https://r/callback',
      }),
    ).toEqual({
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      data: {
        code: 'code',
        client_id: 'id',
        client_secret: 'secret',
        grant_type: 'authorization_code',
        scope: CALENDAR_SCOPE,
        redirect_uri: 'https://r/callback',
      },
    });
  });

  test('a caller-provided scope replaces the default', () => {
    expect(
      computeTokenExchangeRequest({
        authorizeCode: 'code',
        clientId: 'id',
        clientSecret: 'secret',
        redirectUri: 'https://r/callback',
        scope: 'scope',
      }).data.scope,
    ).toBe('scope');
  });

  test('the refresh answer keeps access token, ttl and refresh token', () => {
    expect(
      parseRefreshTokenResponse({
        access_token: 'at',
        expires_in: 3600,
        refresh_token: 'rt',
      }),
    ).toEqual({ accessToken: 'at', expiresIn: 3600, refreshToken: 'rt' });
    expect(parseRefreshTokenResponse({})).toEqual({
      accessToken: undefined,
      expiresIn: undefined,
      refreshToken: undefined,
    });
  });

  test('the exchange answer maps expires_in to the ttl', () => {
    expect(
      parseTokenExchangeResponse({
        access_token: 'at',
        expires_in: 60,
        refresh_token: 'rt',
      }),
    ).toEqual({ accessToken: 'at', refreshToken: 'rt', ttl: 60 });
  });
});

describe('request execution decisions (:135-183)', () => {
  test('GET and DELETE send a query, POST, PATCH and PUT send a body', () => {
    expect(classifyMicrosoftRequestMethod('GET')).toBe('query');
    expect(classifyMicrosoftRequestMethod('delete')).toBe('query');
    expect(classifyMicrosoftRequestMethod('POST')).toBe('body');
    expect(classifyMicrosoftRequestMethod('patch')).toBe('body');
    expect(classifyMicrosoftRequestMethod('PUT')).toBe('body');
  });

  test('an unsupported method raises the Odoo message', () => {
    expect(() => classifyMicrosoftRequestMethod('HEAD')).toThrow(
      'Method not supported [HEAD] not in [GET, POST, PUT, PATCH or DELETE]!',
    );
  });

  test('only the token and graph hosts pass the host assertion', () => {
    expect(isAllowedMicrosoftRequestUrl('', DEFAULT_MICROSOFT_TOKEN_ENDPOINT)).toBe(true);
    expect(isAllowedMicrosoftRequestUrl(DEFAULT_MICROSOFT_GRAPH_ENDPOINT, '/v1.0/me')).toBe(true);
    expect(isAllowedMicrosoftRequestUrl('https://evil.example', '/token')).toBe(false);
    expect(isAllowedMicrosoftRequestUrl('not a url', '')).toBe(false);
    expect(isAllowedMicrosoftRequestUrl('', '')).toBe(false);
  });

  test('204 and 404 are resource-not-found statuses', () => {
    expect(isResourceNotFoundStatus(204)).toBe(true);
    expect(isResourceNotFoundStatus(404)).toBe(true);
    expect(isResourceNotFoundStatus(200)).toBe(false);
    expect(isResourceNotFoundStatus(500)).toBe(false);
  });

  test('a not-found status or empty body gives an empty payload', () => {
    expect(computeMicrosoftResponsePayload(404, '{"error": "not found"}')).toEqual({});
    expect(computeMicrosoftResponsePayload(204, '')).toEqual({});
    expect(computeMicrosoftResponsePayload(200, '')).toEqual({});
  });

  test('the body is JSON, and a Python-falsy JSON value becomes an empty object', () => {
    expect(computeMicrosoftResponsePayload(200, '{"a": 1}')).toEqual({ a: 1 });
    for (const falsy of ['0', 'false', '""', 'null', '{}', '[]']) {
      expect(computeMicrosoftResponsePayload(200, falsy)).toEqual({});
    }
    expect(computeMicrosoftResponsePayload(200, '[1]')).toEqual([1] as never);
  });
});

describe('Date header handling (:155, :172-175)', () => {
  test('a full HTTP date parses to the same instant', () => {
    expect(parseMicrosoftDateHeader('Wed, 21 Oct 2015 07:28:00 GMT')).toEqual(
      new Date(Date.UTC(2015, 9, 21, 7, 28, 0)),
    );
    expect(parseMicrosoftDateHeader('wed, 21 oct 2015 07:28:00 utc')).toEqual(
      new Date(Date.UTC(2015, 9, 21, 7, 28, 0)),
    );
  });

  test('a missing or malformed header is null', () => {
    expect(parseMicrosoftDateHeader(null)).toBeNull();
    expect(parseMicrosoftDateHeader(undefined)).toBeNull();
    expect(parseMicrosoftDateHeader('')).toBeNull();
    expect(parseMicrosoftDateHeader('2015-10-21T07:28:00Z')).toBeNull();
    expect(parseMicrosoftDateHeader('Wed, 21 Oct 2015 07:28:00 +0000')).toBeNull();
    expect(parseMicrosoftDateHeader('Wed, 32 Oct 2015 07:28:00 GMT')).toBeNull();
  });

  test('ask time is the header date, or now when the header fails', () => {
    const now = new Date(Date.UTC(2020, 0, 2, 3, 4, 5));
    expect(computeAskTime('Wed, 21 Oct 2015 07:28:00 GMT', now)).toEqual(
      new Date(Date.UTC(2015, 9, 21, 7, 28, 0)),
    );
    expect(computeAskTime('nope', now)).toBe(now);
    expect(computeAskTime(null, now)).toBe(now);
  });
});
