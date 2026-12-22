import { describe, expect, test } from 'bun:test';

import {
  authenticateParams,
  tokenDecision,
  tokenExpiryToUtc,
  tokenIsValid,
} from '@odoo/addon-l10n-in-edi';

// Ported from odoo-old/addons/l10n_in_edi/models/res_company.py:34-80
// (Odoo 20 @ 67611077d3ee).

const now = new Date('2024-01-01T00:00:00Z');

describe('tokenIsValid', () => {
  test('a token is valid only in the future', () => {
    expect(tokenIsValid({ token: 't', validity: '2024-01-01 05:00:00', now })).toBe(true);
    expect(tokenIsValid({ token: 't', validity: '2023-12-31 23:00:00', now })).toBe(false);
    expect(tokenIsValid({ token: 't', validity: '2024-01-01 00:00:00', now })).toBe(false);
  });

  test('a missing token or validity is invalid', () => {
    expect(tokenIsValid({ token: null, validity: '2024-01-01 05:00:00', now })).toBe(false);
    expect(tokenIsValid({ token: 't', validity: null, now })).toBe(false);
    expect(tokenIsValid({ token: 't', validity: 'not a date', now })).toBe(false);
  });

  test('a Date validity is compared directly', () => {
    expect(tokenIsValid({ token: 't', validity: new Date('2024-01-02T00:00:00Z'), now })).toBe(
      true,
    );
  });
});

describe('tokenDecision', () => {
  const base = {
    username: 'user',
    password: 'pass',
    token: 't',
    validity: '2024-01-01 05:00:00',
    now,
  };

  test('reuse a valid token', () => {
    expect(tokenDecision(base)).toBe('reuse');
  });

  test('authenticate with username and password when the token is not valid', () => {
    expect(tokenDecision({ ...base, validity: '2023-01-01 00:00:00' })).toBe('authenticate');
    expect(tokenDecision({ ...base, token: null })).toBe('authenticate');
    expect(tokenDecision({ ...base, password: null, validity: '2023-01-01 00:00:00' })).toBe(
      'missing',
    );
  });

  test('no username means no token', () => {
    expect(tokenDecision({ ...base, username: null })).toBe('missing');
  });
});

describe('tokenExpiryToUtc', () => {
  test('the API datetime is Indian standard time and is stored in UTC', () => {
    expect(tokenExpiryToUtc('2024-01-01 12:00:00')).toBe('2024-01-01 06:30:00');
  });

  test('the date moves backwards when needed', () => {
    expect(tokenExpiryToUtc('2024-01-01 03:00:00')).toBe('2023-12-31 21:30:00');
  });

  test('a Date is treated as the naive value', () => {
    expect(tokenExpiryToUtc(new Date('2024-01-01T12:00:00Z'))).toBe('2024-01-01 06:30:00');
  });

  test('an invalid value throws RangeError', () => {
    expect(() => tokenExpiryToUtc('nope')).toThrow(RangeError);
  });
});

test('authenticateParams mirrors the three API fields', () => {
  expect(authenticateParams({ username: 'u', password: 'p', gstin: '24AAGCC7144L6ZE' })).toEqual({
    username: 'u',
    password: 'p',
    gstin: '24AAGCC7144L6ZE',
  });
});
