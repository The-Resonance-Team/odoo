import { describe, expect, test } from 'bun:test';

import { computeReferencePrefix, singularizeReferencePrefix } from '../index';

const frozenNow = new Date('2011-11-02T12:00:21Z');

// Odoo 20 source: payment_transaction.py:20-47, payment/utils.py
// singularize_reference_prefix.
describe('computeReferencePrefix', () => {
  test('a Flutterwave reference prefix is singularized with the UTC datetime', () => {
    // test_reference_is_singularized (freeze_time 2011-11-02 12:00:21)
    const result = computeReferencePrefix({
      providerCode: 'flutterwave',
      now: frozenNow,
      computePrefix: () => null,
    });
    expect(result).toEqual({ prefix: 'tx-20111102120021', singularized: true });
  });

  test('a document prefix computed by the caller is singularized too', () => {
    const result = computeReferencePrefix({
      providerCode: 'flutterwave',
      prefix: null,
      now: frozenNow,
      computePrefix: () => 'INV1',
    });
    expect(result.prefix).toBe('INV1-20111102120021');
  });

  test('the caller prefix wins and the compute hook is not called', () => {
    let called = false;
    const result = computeReferencePrefix({
      providerCode: 'flutterwave',
      prefix: 'SO42',
      now: frozenNow,
      computePrefix: () => {
        called = true;
        return 'INV1';
      },
    });
    expect(result.prefix).toBe('SO42-20111102120021');
    expect(called).toBe(false);
  });

  test('an empty computed prefix falls back to tx, like Python `or None`', () => {
    const result = computeReferencePrefix({
      providerCode: 'flutterwave',
      now: frozenNow,
      computePrefix: () => '',
    });
    expect(result.prefix).toBe('tx-20111102120021');
  });

  test('the separator is configurable', () => {
    const result = computeReferencePrefix({
      providerCode: 'flutterwave',
      prefix: 'tx',
      separator: '_',
      now: frozenNow,
    });
    expect(result.prefix).toBe('tx_20111102120021');
  });

  test('another provider is delegated to the base behavior', () => {
    let called = false;
    const result = computeReferencePrefix({
      providerCode: 'stripe',
      prefix: null,
      now: frozenNow,
      computePrefix: () => {
        called = true;
        return 'INV1';
      },
    });
    expect(result).toEqual({ prefix: null, singularized: false });
    expect(called).toBe(false);
  });
});

describe('singularizeReferencePrefix', () => {
  test('a missing prefix becomes tx', () => {
    expect(singularizeReferencePrefix(null, '-', frozenNow)).toBe('tx-20111102120021');
    expect(singularizeReferencePrefix(undefined, '-', frozenNow)).toBe('tx-20111102120021');
  });

  test('an empty prefix is kept, unlike a missing one', () => {
    expect(singularizeReferencePrefix('', '-', frozenNow)).toBe('-20111102120021');
  });
});
