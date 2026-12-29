import { describe, expect, test } from 'bun:test';

import { referencePrefix, singularizeReferencePrefix } from '@odoo/addon-payment-aps';

// 2026-12-25T13:14:15Z, the UTC datetime Odoo's fields.Datetime.now() would give.
const now = new Date(Date.UTC(2026, 11, 25, 13, 14, 15));
const stamp = '20261225131415';

describe('singularize_reference_prefix (payment/utils.py:116-143)', () => {
  test('the default prefix and separator', () => {
    expect(singularizeReferencePrefix(now)).toBe(`tx-${stamp}`);
  });

  test('a custom prefix and separator', () => {
    expect(singularizeReferencePrefix(now, 'validation', '_')).toBe(`validation_${stamp}`);
  });

  test('a null prefix becomes tx, an empty prefix stays empty', () => {
    expect(singularizeReferencePrefix(now, null)).toBe(`tx-${stamp}`);
    expect(singularizeReferencePrefix(now, '')).toBe(`-${stamp}`);
  });

  test('maxLength truncates the prefix to keep the datetime', () => {
    expect(singularizeReferencePrefix(now, 'validation', '-', 5 + 1 + 14)).toBe(`valid-${stamp}`);
  });

  test('maxLength 0 is falsy and does not truncate', () => {
    expect(singularizeReferencePrefix(now, 'validation', '-', 0)).toBe(`validation-${stamp}`);
  });

  test('a maxLength too small for the datetime throws', () => {
    expect(() => singularizeReferencePrefix(now, 'tx', '-', 15)).toThrow();
  });
});

describe('_compute_reference APS override (payment_transaction.py:18-38)', () => {
  test('aps discards the custom prefix', () => {
    for (const prefix of [null, '', 'S0001', 'INV/20222/001', 'dummy ref']) {
      expect(referencePrefix('aps', prefix, now)).toBe(`tx-${stamp}`);
    }
  });

  test('the aps prefix is made of word characters and dashes only', () => {
    // test_payment_transaction.py::test_reference_contains_only_valid_characters
    for (const prefix of [null, '', 'S0001', 'INV/20222/001', 'dummy ref']) {
      expect(referencePrefix('aps', prefix, now)).toMatch(/^[\w-]+$/);
    }
  });

  test('another provider keeps its prefix for the base implementation', () => {
    expect(referencePrefix('stripe', 'INV/2022/001', now)).toBe('INV/2022/001');
    expect(referencePrefix('stripe', null, now)).toBeNull();
  });
});
