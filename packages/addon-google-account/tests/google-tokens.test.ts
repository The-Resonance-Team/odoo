import { describe, expect, test } from 'bun:test';

import {
  TOKEN_GENERATION_ERROR_MESSAGE,
  parseRefreshTokenResponse,
  parseTokenResponse,
} from '../index';

// Source: odoo-old/addons/google_account/models/google_service.py :71-105.

describe('parseTokenResponse', () => {
  test('reads access_token, refresh_token and expires_in', () => {
    expect(
      parseTokenResponse({ access_token: 'a', refresh_token: 'r', expires_in: 3600, extra: 'x' }),
    ).toEqual({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 3600,
    });
  });

  test('missing keys become null', () => {
    expect(parseTokenResponse({ access_token: 'a' })).toEqual({
      accessToken: 'a',
      refreshToken: null,
      expiresIn: null,
    });
    expect(parseTokenResponse({})).toEqual({
      accessToken: null,
      refreshToken: null,
      expiresIn: null,
    });
  });
});

describe('parseRefreshTokenResponse', () => {
  test('reads access_token and expires_in only', () => {
    expect(
      parseRefreshTokenResponse({ access_token: 'a', refresh_token: 'r', expires_in: 3599 }),
    ).toEqual({
      accessToken: 'a',
      expiresIn: 3599,
    });
  });

  test('missing keys become null', () => {
    expect(parseRefreshTokenResponse({})).toEqual({ accessToken: null, expiresIn: null });
  });
});

describe('TOKEN_GENERATION_ERROR_MESSAGE', () => {
  test('is the Odoo error text', () => {
    expect(TOKEN_GENERATION_ERROR_MESSAGE).toBe(
      'Something went wrong during your token generation. Maybe your Authorization Code is invalid or already expired',
    );
  });
});
