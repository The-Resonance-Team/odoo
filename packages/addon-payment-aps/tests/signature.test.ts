import { describe, expect, test } from 'bun:test';

import { calculateSignature, checkSignature, signatureKey } from '@odoo/addon-payment-aps';

// The payment_data fixture of payment_aps/tests/common.py:27-55, with
// cls.amount = 1111.11, cls.reference = 'Test Transaction' and the provider
// credentials from setUpClass. The expected hash is the addon's own
// payment_data_signature, asserted by
// test_processing_flows.py::test_compute_signature_returns_correct_signature.
const paymentData = {
  access_code: 'dummy',
  amount: 1111.11,
  authorization_code: '123456',
  card_holder_name: 'Mitchell',
  card_number: '************1111',
  command: 'PURCHASE',
  currency: 'USD',
  customer_email: '\tadmin@yourcompany.example.com',
  customer_ip: '123.456.78.90',
  eci: 'ECOMMERCE',
  expiry_date: '2212',
  fort_id: '169996210006464984',
  language: 'en',
  merchant_identifier: '123456abc',
  merchant_reference: 'Test Transaction',
  payment_option: 'VISA',
  response_code: '14000',
  response_message: 'Success',
  signature: '6d2bb7904ac6141a0c10375c70fd417616c740bb1ddab862a224777880aa3600',
  status: '14',
  token_name: '123abc456def789',
};

describe('_aps_calculate_signature (payment_provider.py:63-75)', () => {
  test("matches Odoo's payment_data_signature vector", () => {
    expect(calculateSignature(paymentData, 'dummy')).toBe(
      '6d2bb7904ac6141a0c10375c70fd417616c740bb1ddab862a224777880aa3600',
    );
  });

  test('the signature key is excluded from the signed string', () => {
    expect(calculateSignature({ ...paymentData, signature: 'other' }, 'dummy')).toBe(
      calculateSignature(paymentData, 'dummy'),
    );
  });

  test('keys are sorted, not taken in insertion order', () => {
    expect(calculateSignature({ b: '2', a: '1' }, 'k')).toBe(
      calculateSignature({ a: '1', b: '2' }, 'k'),
    );
  });

  test('the key wraps the signed string on both sides', () => {
    expect(calculateSignature({}, 'abc')).toBe(
      'bbb59da3af939f7af5f360f2ceb80a496e3bae1cd87dde426db0ae40677e1c2c', // sha256('abcabc')
    );
  });

  test('a different key changes the hash', () => {
    expect(calculateSignature({ a: '1' }, 'k1')).not.toBe(calculateSignature({ a: '1' }, 'k2'));
  });
});

describe('signature key choice (payment_provider.py:73)', () => {
  const keys = { request: 'request-phrase', response: 'response-phrase' };

  test('incoming data uses the response phrase', () => {
    expect(signatureKey(keys, true)).toBe('response-phrase');
  });

  test('outgoing data uses the request phrase', () => {
    expect(signatureKey(keys, false)).toBe('request-phrase');
  });
});

describe('verify_signature decision (payment/utils.py:248-263)', () => {
  test('a matching signature is valid', () => {
    expect(checkSignature('abc', 'abc')).toBe('valid');
  });

  test('a missing received signature is missing, even with an expected one', () => {
    expect(checkSignature(undefined, 'abc')).toBe('missing');
    expect(checkSignature('', 'abc')).toBe('missing');
    expect(checkSignature(null, 'abc')).toBe('missing');
  });

  test('a missing or different expected signature is invalid', () => {
    expect(checkSignature('abc', undefined)).toBe('invalid');
    expect(checkSignature('abc', '')).toBe('invalid');
    expect(checkSignature('abc', 'abd')).toBe('invalid');
    expect(checkSignature('abc', 'abcd')).toBe('invalid');
  });
});
