import { describe, expect, test } from 'bun:test';

import {
  computeReference,
  MAX_REFERENCE_LENGTH,
  singularizeReferencePrefix,
} from '@odoo/addon-payment-worldline';

const NOW = new Date('2026-12-25T01:07:00Z');
const STAMP = '20261225010700';

describe('payment_utils.singularize_reference_prefix (payment/utils.py)', () => {
  test('suffixes the prefix with the UTC datetime', () => {
    expect(singularizeReferencePrefix('WL', '-', undefined, NOW)).toBe(`WL-${STAMP}`);
  });

  test('a null prefix falls back to tx', () => {
    expect(singularizeReferencePrefix(null, '-', undefined, NOW)).toBe(`tx-${STAMP}`);
    expect(singularizeReferencePrefix(undefined, '-', undefined, NOW)).toBe(`tx-${STAMP}`);
  });

  test('maxLength strips the end of the prefix before suffixing', () => {
    expect(singularizeReferencePrefix('hello-world', '-', 20, NOW)).toBe(`hello-${STAMP}`);
  });

  test('a maxLength that cannot fit the datetime is an error', () => {
    expect(() => singularizeReferencePrefix('x', '-', 14, NOW)).toThrow();
  });
});

describe('_compute_reference (payment_transaction.py)', () => {
  test('a reference of at most 30 characters is kept', () => {
    const reference = 'a'.repeat(MAX_REFERENCE_LENGTH);
    expect(computeReference({ providerCode: 'worldline', reference, now: NOW })).toEqual({
      reference,
      recomputed: false,
    });
  });

  test('a longer Worldline reference is recomputed from the WL prefix', () => {
    expect(
      computeReference({ providerCode: 'worldline', reference: 'a'.repeat(31), now: NOW }),
    ).toEqual({ reference: `WL-${STAMP}`, recomputed: true });
  });

  test('the length counts code points, not UTF-16 units', () => {
    const reference = '😀'.repeat(MAX_REFERENCE_LENGTH);
    expect(computeReference({ providerCode: 'worldline', reference, now: NOW })).toEqual({
      reference,
      recomputed: false,
    });
  });

  test('another provider is untouched', () => {
    const reference = 'a'.repeat(31);
    expect(computeReference({ providerCode: 'custom', reference, now: NOW })).toEqual({
      reference,
      recomputed: false,
    });
  });

  test('the separator is used by the singularized prefix', () => {
    expect(
      computeReference({
        providerCode: 'worldline',
        reference: 'a'.repeat(31),
        separator: '_',
        now: NOW,
      }).reference,
    ).toBe(`WL_${STAMP}`);
  });
});
