import { describe, expect, test } from 'bun:test';

import { checkPayuSignature, generatePayuSignature } from '../index';

// Odoo 20 sources: odoo-old/addons/payment_payu/tests/common.py (PayuCommon
// payment data: partner Norbert Buyer, amount 1111.11, salt test_salt) and
// tests/test_payment_provider.py:10-28 (the two expected signatures).

const salt = 'test_salt';
const paymentData = {
  txnid: 'Test Transaction',
  amount: 1111.11,
  status: 'success',
  productinfo: 'Odoo Payment',
  firstname: 'Norbert',
  email: 'norbert.buyer@example.com',
  phone: '0032 12 34 56 78',
  mihpayid: 'test_123',
};

describe('generatePayuSignature (_payu_generate_signature, payment_provider.py:102-116)', () => {
  test('incoming data matches the Odoo expected signature', () => {
    expect(generatePayuSignature(paymentData, { salt, incoming: true })).toBe(
      '8b4dea378f62cdbfcd740397591597b32d05d8904aa3fb362deb0ac612c169d6dc25d7b8cba6c64203dca1ab462adddc87b2a99fda13b7181624b6e811cb1394',
    );
  });

  test('outgoing data matches the Odoo expected signature', () => {
    expect(generatePayuSignature(paymentData, { salt })).toBe(
      '2ef7d15c2efa7a11e19935b9d698d2acc8cba173e1c6dbb12b837be6a6c295e9b31c13fc65c669dda0fe0650d317f61b8e4dc270db2274f5dbdf5ced7bff5cc4',
    );
  });

  test('the salt argument overrides a salt field in the payment data', () => {
    expect(generatePayuSignature({ ...paymentData, salt: 'ignored' }, { salt })).toBe(
      generatePayuSignature(paymentData, { salt }),
    );
  });

  test('a missing key joins as an empty string, a present null as "None"', () => {
    expect(
      generatePayuSignature({ ...paymentData, email: undefined }, { salt, incoming: true }),
    ).toBe(generatePayuSignature({ ...paymentData, email: '' }, { salt, incoming: true }));
    expect(generatePayuSignature({ ...paymentData, email: null }, { salt, incoming: true })).toBe(
      generatePayuSignature({ ...paymentData, email: 'None' }, { salt, incoming: true }),
    );
  });

  test('booleans follow Python str(): "True" and "False"', () => {
    expect(generatePayuSignature({ ...paymentData, email: true }, { salt, incoming: true })).toBe(
      generatePayuSignature({ ...paymentData, email: 'True' }, { salt, incoming: true }),
    );
    expect(generatePayuSignature({ ...paymentData, email: false }, { salt, incoming: true })).toBe(
      generatePayuSignature({ ...paymentData, email: 'False' }, { salt, incoming: true }),
    );
  });
});

describe('checkPayuSignature (payment_utils.verify_signature decision)', () => {
  const expected = generatePayuSignature(paymentData, { salt, incoming: true });

  test('a matching signature is accepted', () => {
    expect(checkPayuSignature(expected, expected)).toEqual({ ok: true });
  });

  test('a missing received signature is reported as missing', () => {
    expect(checkPayuSignature(undefined, expected)).toEqual({ ok: false, reason: 'missing' });
    expect(checkPayuSignature(null, expected)).toEqual({ ok: false, reason: 'missing' });
    expect(checkPayuSignature('', expected)).toEqual({ ok: false, reason: 'missing' });
  });

  test('a different signature is invalid', () => {
    expect(checkPayuSignature('deadbeef', expected)).toEqual({ ok: false, reason: 'invalid' });
    expect(checkPayuSignature(`${expected}0`, expected)).toEqual({ ok: false, reason: 'invalid' });
  });

  test('a non-empty received signature with no expected signature is invalid', () => {
    expect(checkPayuSignature(expected, '')).toEqual({ ok: false, reason: 'invalid' });
  });
});
