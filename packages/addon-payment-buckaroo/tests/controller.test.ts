import { describe, expect, test } from 'bun:test';

import { RETURN_URL, WEBHOOK_URL, checkSignature, normalizeDataKeys } from '../index';

describe('controller routes', () => {
  test('keeps the Odoo return and webhook URLs', () => {
    expect(RETURN_URL).toBe('/payment/buckaroo/return');
    expect(WEBHOOK_URL).toBe('/payment/buckaroo/webhook');
  });
});

describe('normalizeDataKeys', () => {
  test('lower-cases every key and keeps the values', () => {
    expect(
      normalizeDataKeys({
        Brq_InvoiceNumber: 'Test Transaction',
        BRQ_STATUSCODE: '190',
        brq_signature: 'abc',
      }),
    ).toEqual({
      brq_invoicenumber: 'Test Transaction',
      brq_statuscode: '190',
      brq_signature: 'abc',
    });
  });

  test('keeps the last value when two keys collide after lower-casing', () => {
    expect(normalizeDataKeys({ BRQ_A: 'first', Brq_a: 'second' })).toEqual({ brq_a: 'second' });
  });

  test('does not mutate the input', () => {
    const data = { Brq_A: '1' };
    normalizeDataKeys(data);
    expect(data).toEqual({ Brq_A: '1' });
  });
});

describe('checkSignature', () => {
  test('accepts a matching signature', () => {
    expect(checkSignature('abc123', 'abc123')).toBe('valid');
  });

  test('rejects a missing received signature', () => {
    expect(checkSignature(undefined, 'abc123')).toBe('missing');
    expect(checkSignature(null, 'abc123')).toBe('missing');
    expect(checkSignature('', 'abc123')).toBe('missing');
  });

  test('rejects a mismatch', () => {
    expect(checkSignature('abc123', 'abc124')).toBe('invalid');
  });

  test('rejects when the expected signature is empty', () => {
    expect(checkSignature('abc123', '')).toBe('invalid');
    expect(checkSignature('abc123', null)).toBe('invalid');
  });
});
