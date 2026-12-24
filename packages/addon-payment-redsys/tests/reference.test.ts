import { describe, expect, test } from 'bun:test';

import {
  REFERENCE_SEPARATOR,
  computeRedsysReference,
  initialProviderReference,
  referencePrefix,
} from '@odoo/addon-payment-redsys';

// Source: addons/payment_redsys/models/payment_transaction.py:21-54.
describe('Redsys reference', () => {
  const now = new Date(1_700_000_000_000);

  test('the prefix is the last ten digits of the epoch seconds (payment_transaction.py:52)', () => {
    expect(referencePrefix(now)).toBe('1700000000');
    expect(referencePrefix(new Date(1_700_000_000_123))).toBe('1700000000');
  });

  test('the reference is alphanumeric and 9 to 12 characters long (Odoo tests:11-19)', () => {
    const reference = computeRedsysReference({ now });
    expect(reference).toMatch(/^[a-zA-Z0-9]+$/);
    expect(reference.length).toBeGreaterThanOrEqual(9);
    expect(reference.length).toBeLessThanOrEqual(12);
  });

  test('a collision appends the separator and the next sequence number', () => {
    expect(REFERENCE_SEPARATOR).toBe('S');
    const reference = computeRedsysReference({
      now,
      existingReferences: ['1700000000', '1700000000S1', '1700000000S7', '1700000000Sx'],
    });
    expect(reference).toBe('1700000000S8');
    expect(reference.length).toBeLessThanOrEqual(12);
  });

  test('references from another prefix are ignored', () => {
    expect(
      computeRedsysReference({ now, existingReferences: ['1699999999', '1699999999S4'] }),
    ).toBe('1700000000');
  });

  test('create() starts the provider reference at the transaction reference', () => {
    expect(initialProviderReference('redsys', '1700000000')).toBe('1700000000');
    expect(initialProviderReference('stripe', '1700000000')).toBeNull();
  });
});
