import { describe, expect, test } from 'bun:test';

import {
  LANGUAGE_CODES_MAPPING,
  getLanguageCode,
  singularizeReferencePrefix,
  verifySignature,
} from '@odoo/addon-payment-asiapay';

const FROZEN_NOW = new Date(Date.UTC(2011, 10, 2, 12, 0, 21));

describe('singularize_reference_prefix (payment/utils.py:116-149)', () => {
  test('the default prefix is tx', () => {
    expect(singularizeReferencePrefix(undefined, '-', undefined, FROZEN_NOW)).toBe(
      'tx-20111102120021',
    );
    expect(singularizeReferencePrefix(null, '-', undefined, FROZEN_NOW)).toBe('tx-20111102120021');
  });

  test('an empty prefix stays empty, unlike null', () => {
    // Python only replaces None, not ''.
    expect(singularizeReferencePrefix('', '-', undefined, FROZEN_NOW)).toBe('-20111102120021');
  });

  test('the datetime is UTC, zero padded', () => {
    expect(
      singularizeReferencePrefix('x', '_', undefined, new Date(Date.UTC(2024, 0, 5, 3, 4, 5))),
    ).toBe('x_20240105030405');
  });

  test('maxLength cuts the prefix by code point', () => {
    expect(singularizeReferencePrefix('abcdef', '-', 20, FROZEN_NOW)).toBe('abcde-20111102120021');
    expect(singularizeReferencePrefix('😀😀😀😀😀😀', '-', 20, FROZEN_NOW)).toBe(
      '😀😀😀😀😀-20111102120021',
    );
  });

  test('a maxLength too short for separator and datetime throws', () => {
    expect(() => singularizeReferencePrefix('x', '-', 15, FROZEN_NOW)).toThrow();
    expect(singularizeReferencePrefix('x', '-', 16, FROZEN_NOW)).toBe('x-20111102120021');
  });
});

describe('get_language_code (payment/utils.py:194-212)', () => {
  test('an exact tag wins', () => {
    expect(getLanguageCode('zh_HK', LANGUAGE_CODES_MAPPING)).toBe('C');
    expect(getLanguageCode('vi_VN', LANGUAGE_CODES_MAPPING)).toBe('S');
  });

  test('a country code is the fallback for an unlisted tag', () => {
    expect(getLanguageCode('en_US', LANGUAGE_CODES_MAPPING)).toBe('E');
    expect(getLanguageCode('en_GB', LANGUAGE_CODES_MAPPING)).toBe('E');
    expect(getLanguageCode('ja_JP', LANGUAGE_CODES_MAPPING)).toBe('J');
  });

  test('the mapping fallback key is used last', () => {
    expect(getLanguageCode('pt_BR', LANGUAGE_CODES_MAPPING)).toBe('E');
  });

  test('no match at all returns None like Python', () => {
    expect(getLanguageCode('pt_BR', LANGUAGE_CODES_MAPPING, 'xx')).toBeNull();
    expect(getLanguageCode('pt_BR', {})).toBeNull();
  });
});

describe('verify_signature (payment/utils.py:248-263)', () => {
  test('equal signatures are valid', () => {
    expect(verifySignature('abc123', 'abc123')).toBe('valid');
  });

  test('a missing received signature is rejected', () => {
    expect(verifySignature(null, 'abc123')).toBe('missing-signature');
    expect(verifySignature('', 'abc123')).toBe('missing-signature');
  });

  test('a mismatch or a missing expected signature is invalid', () => {
    expect(verifySignature('abc123', 'abc124')).toBe('invalid-signature');
    expect(verifySignature('abc123', null)).toBe('invalid-signature');
    expect(verifySignature('abc', 'abcd')).toBe('invalid-signature');
  });
});
