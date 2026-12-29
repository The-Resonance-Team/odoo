import { describe, expect, test } from 'bun:test';

import { calculateSignature } from '@odoo/addon-payment-redsys';

import { ENCODED_MERCHANT_PARAMETERS, EXPECTED_SIGNATURE, REFERENCE, SECRET_KEY } from './fixtures';

// Source: addons/payment_redsys/models/payment_provider.py:72-92.
describe('calculateSignature', () => {
  test("reproduces Odoo's test vector (tests/test_processing_flows.py:81-85)", () => {
    expect(calculateSignature(ENCODED_MERCHANT_PARAMETERS, REFERENCE, SECRET_KEY)).toBe(
      EXPECTED_SIGNATURE,
    );
  });

  test('the reference is zero-padded to 16 bytes (payment_provider.py:86)', () => {
    expect(calculateSignature('payload', 'abc', SECRET_KEY)).toBe(
      calculateSignature('payload', `abc${'\0'.repeat(13)}`, SECRET_KEY),
    );
  });

  test('the signature is URL-safe Base64 with padding (payment_provider.py:92)', () => {
    const signature = calculateSignature('payload', '1700000000', SECRET_KEY);
    expect(signature).toMatch(/^[A-Za-z0-9_-]+=*$/);
    expect(signature.endsWith('=')).toBe(true);
  });

  test('the merchant parameters are signed verbatim', () => {
    expect(calculateSignature('a', REFERENCE, SECRET_KEY)).not.toBe(
      calculateSignature('b', REFERENCE, SECRET_KEY),
    );
  });

  test('an invalid key length is refused', () => {
    expect(() => calculateSignature('payload', REFERENCE, 'abc')).toThrow(
      'Invalid TripleDES key size',
    );
  });
});
