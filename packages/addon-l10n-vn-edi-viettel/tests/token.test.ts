import { describe, expect, test } from 'bun:test';

import {
  credentialsCompany,
  isAccessTokenValid,
  parseTokenResponse,
  type CompanyCredentials,
} from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/res_company.py
// (Odoo 20 @ 67611077d3ee) and test_edi.py test_access_token.

function company(overrides: Partial<CompanyCredentials> = {}): CompanyCredentials {
  return {
    id: 1,
    username: null,
    password: null,
    token: null,
    tokenExpiry: null,
    ...overrides,
  };
}

describe('credentialsCompany (res_company.py:36-47)', () => {
  test('own credentials win', () => {
    const own = company({ id: 2, username: 'u', password: 'p' });
    expect(
      credentialsCompany({
        company: own,
        parents: [company({ id: 1, username: 'a', password: 'b' })],
      }),
    ).toBe(own);
  });

  test('the last parent with credentials is used', () => {
    const parents = [
      company({ id: 10, username: 'a', password: 'b' }),
      company({ id: 11, username: 'c', password: 'd' }),
      company({ id: 12, username: null, password: null }),
    ];
    expect(credentialsCompany({ company: company(), parents })?.id).toBe(11);
  });

  test('a parent needs both a username and a password', () => {
    const parents = [
      company({ id: 10, username: 'a', password: null }),
      company({ id: 11, username: null, password: 'b' }),
    ];
    expect(credentialsCompany({ company: company(), parents })).toBeNull();
  });

  test('none anywhere is null (an empty recordset in Odoo)', () => {
    expect(credentialsCompany({ company: company(), parents: [] })).toBeNull();
  });
});

describe('isAccessTokenValid (res_company.py:52-54)', () => {
  const now = new Date('2024-01-01T02:05:00Z');

  test('a token with a future expiry is reused', () => {
    expect(isAccessTokenValid('123', new Date('2024-01-01T02:10:00Z'), now)).toBe(true);
  });

  test('an expired token is not reused', () => {
    expect(isAccessTokenValid('123', new Date('2024-01-01T02:00:00Z'), now)).toBe(false);
  });

  test('no token or no expiry is invalid', () => {
    expect(isAccessTokenValid(null, new Date('2024-01-01T02:10:00Z'), now)).toBe(false);
    expect(isAccessTokenValid('123', null, now)).toBe(false);
  });
});

describe('parseTokenResponse (res_company.py:57-75)', () => {
  const now = new Date('2024-01-01T02:00:00Z');

  test('a valid answer stores the token for expires_in seconds', () => {
    expect(parseTokenResponse({ access_token: '123', expires_in: '600' }, now)).toEqual({
      kind: 'ok',
      token: '123',
      expiry: new Date('2024-01-01T02:10:00Z'),
    });
  });

  test('a numeric expires_in is accepted', () => {
    expect(parseTokenResponse({ access_token: '123', expires_in: 600 }, now)).toEqual({
      kind: 'ok',
      token: '123',
      expiry: new Date('2024-01-01T02:10:00Z'),
    });
  });

  test('a missing access_token is a connection error', () => {
    expect(parseTokenResponse({ expires_in: '600' }, now)).toEqual({
      kind: 'error',
      error: 'Connection to the API failed, please try again later.',
    });
  });

  test('an unparsable expires_in is a parsing error', () => {
    expect(parseTokenResponse({ access_token: '123', expires_in: 'soon' }, now)).toEqual({
      kind: 'error',
      error: 'Error while parsing API answer. Please try again later.',
    });
  });
});
