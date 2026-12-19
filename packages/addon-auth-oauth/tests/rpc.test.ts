import { describe, expect, test } from 'bun:test';

import {
  AUTHORIZATION_HEADER_PARAM,
  interpretOAuthRpcResponse,
  parseWwwAuthenticate,
  planOAuthRpcRequest,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/models/res_users.py:47-60.
// The WWW-Authenticate parsing mirrors werkzeug's WWWAuthenticate.from_header.

describe('planOAuthRpcRequest (res_users.py:47-52)', () => {
  test('the header mode sends a bearer Authorization header', () => {
    expect(
      planOAuthRpcRequest({
        endpoint: 'https://example.com/userinfo',
        accessToken: 'tok',
        authorizationHeader: true,
      }),
    ).toEqual({
      url: 'https://example.com/userinfo',
      headers: { Authorization: 'Bearer tok' },
      params: {},
    });
  });

  test('the default mode sends the token as a query parameter', () => {
    expect(
      planOAuthRpcRequest({
        endpoint: 'https://example.com/userinfo',
        accessToken: 'tok',
        authorizationHeader: false,
      }),
    ).toEqual({
      url: 'https://example.com/userinfo',
      headers: {},
      params: { access_token: 'tok' },
    });
  });

  test('the parameter name is the Odoo key', () => {
    expect(AUTHORIZATION_HEADER_PARAM).toBe('auth_oauth.authorization_header');
  });
});

describe('parseWwwAuthenticate (res_users.py:9-12,56-58)', () => {
  test('parses a bearer challenge and its quoted parameters', () => {
    expect(
      parseWwwAuthenticate(
        'Bearer realm="example", error="invalid_token", error_description="The access token expired"',
      ),
    ).toEqual({
      type: 'bearer',
      params: {
        realm: 'example',
        error: 'invalid_token',
        error_description: 'The access token expired',
      },
    });
  });

  test('the scheme is lowercased and other schemes are kept', () => {
    expect(parseWwwAuthenticate('Basic realm="x"')).toEqual({
      type: 'basic',
      params: { realm: 'x' },
    });
  });

  test('an empty header is null', () => {
    expect(parseWwwAuthenticate(undefined)).toBeNull();
    expect(parseWwwAuthenticate('')).toBeNull();
  });
});

describe('interpretOAuthRpcResponse (res_users.py:53-60)', () => {
  test('a successful response returns its JSON as-is, error included', () => {
    expect(interpretOAuthRpcResponse({ ok: true, json: { sub: 's' } })).toEqual({ sub: 's' });
    expect(interpretOAuthRpcResponse({ ok: true, json: { error: 'invalid_token' } })).toEqual({
      error: 'invalid_token',
    });
  });

  test('a bearer challenge with an error is returned as its parameters', () => {
    expect(
      interpretOAuthRpcResponse({
        ok: false,
        wwwAuthenticate: 'Bearer realm="example", error="invalid_token"',
      }),
    ).toEqual({ realm: 'example', error: 'invalid_token' });
  });

  test('any other failure is invalid_request', () => {
    expect(interpretOAuthRpcResponse({ ok: false })).toEqual({
      error: 'invalid_request',
    });
    expect(
      interpretOAuthRpcResponse({
        ok: false,
        wwwAuthenticate: 'Basic realm="example"',
      }),
    ).toEqual({ error: 'invalid_request' });
    expect(
      interpretOAuthRpcResponse({
        ok: false,
        wwwAuthenticate: 'Bearer realm="no-error"',
      }),
    ).toEqual({ error: 'invalid_request' });
  });
});
