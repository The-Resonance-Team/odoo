import { describe, expect, test } from 'bun:test';

import { isReferenceLengthValid, singularizeReferencePrefix } from '@odoo/addon-payment-qfpay';

const now = new Date(2026, 10, 13, 1, 2, 3);

describe('_compute_reference (payment_transaction.py:17-58)', () => {
  test('a 300 character prefix still fits 128 characters', () => {
    const reference = singularizeReferencePrefix('x'.repeat(300), { maxLength: 128, now });
    expect(reference).toHaveLength(128);
    expect(isReferenceLengthValid(reference)).toBe(true);
  });

  test('truncates to leave room for the separator and the datetime', () => {
    expect(singularizeReferencePrefix('x'.repeat(300), { maxLength: 128, now })).toBe(
      `${'x'.repeat(113)}-20261113010203`,
    );
  });

  test('no prefix falls back to tx', () => {
    expect(singularizeReferencePrefix(null, { now })).toBe('tx-20261113010203');
  });

  test('custom separator', () => {
    expect(singularizeReferencePrefix('INV', { separator: '_', now })).toBe('INV_20261113010203');
  });

  test('maxLength must leave room for the datetime', () => {
    expect(() => singularizeReferencePrefix('x', { maxLength: 10 })).toThrow();
  });

  test('counts code points like Python slicing', () => {
    const reference = singularizeReferencePrefix('😀'.repeat(200), { maxLength: 128, now });
    expect([...reference]).toHaveLength(128);
  });

  test('the 128 character limit is inclusive', () => {
    expect(isReferenceLengthValid('x'.repeat(128))).toBe(true);
    expect(isReferenceLengthValid('x'.repeat(129))).toBe(false);
  });
});
