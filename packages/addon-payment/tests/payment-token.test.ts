import { describe, expect, test } from 'bun:test';

import { buildDisplayName, checkPartnerIsNotPublic, checkTokenCanBeUnarchived } from '../index';

// Source: addons/payment/models/payment_token.py and
// tests/test_payment_token.py display-name cases.

const createDate = new Date('2024-01-31T10:00:00Z');

describe('payment token display name (payment_token.py:91-141)', () => {
  test('payment details are padded with bullets', () => {
    expect(buildDisplayName({ paymentDetails: '1234', createDate })).toBe('•••• 1234');
  });

  test('padding shrinks with maxLength', () => {
    expect(buildDisplayName({ paymentDetails: '1234', createDate }, 6)).toBe('• 1234');
    expect(buildDisplayName({ paymentDetails: '1234', createDate }, 5)).toBe('1234');
  });

  test('padding can be disabled', () => {
    expect(buildDisplayName({ paymentDetails: '1234', createDate }, 34, false)).toBe('1234');
  });

  test('empty details show the creation date', () => {
    expect(buildDisplayName({ paymentDetails: '', createDate })).toBe(
      'Payment details saved on 2024/01/31',
    );
  });

  test('no creation date means no display name', () => {
    expect(buildDisplayName({ paymentDetails: '1234', createDate: null })).toBe('');
  });

  test('too-long details are trimmed from the left', () => {
    expect(buildDisplayName({ paymentDetails: '1234567890', createDate }, 4)).toBe('7890');
    expect(buildDisplayName({ paymentDetails: '1234567890', createDate }, 0)).toBe('');
  });
});

describe('payment token guards', () => {
  test('unarchiving requires an active method and provider', () => {
    expect(
      checkTokenCanBeUnarchived([{ paymentMethodActive: true, providerActive: true }]),
    ).toBeNull();
    expect(
      checkTokenCanBeUnarchived([{ paymentMethodActive: false, providerActive: true }]),
    ).toContain('inactive payment methods');
    expect(
      checkTokenCanBeUnarchived([{ paymentMethodActive: true, providerActive: false }]),
    ).toContain('archived providers');
  });

  test('the public partner can never own a token', () => {
    expect(checkPartnerIsNotPublic(true)).toContain('public partner');
    expect(checkPartnerIsNotPublic(false)).toBeNull();
  });
});
