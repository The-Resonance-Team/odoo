import { describe, expect, test } from 'bun:test';

import {
  PAYMENT_STATUS_ROUTE,
  calculateSignature,
  checkAccessToken,
  planCheckoutReturn,
  planWebhook,
} from '@odoo/addon-payment-nuvei';

import { PAYMENT_DATA, PAYMENT_DATA_SIGNATURE, REFERENCE, SECRET_KEY } from './fixtures';

// The controller is http.Controller code with no Odoo unit tests of its own;
// addons/payment_nuvei/tests/test_processing_flows.py patches the ORM and
// asserts that the notification is recorded. These tests assert the decision
// that leads there (Odoo 20 @ 67611077d3ee).
describe('nuvei_return_from_checkout (controllers/main.py:20-51)', () => {
  test('a valid return records the payment data and redirects to the status page', () => {
    expect(
      planCheckoutReturn({
        data: PAYMENT_DATA,
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({
      action: 'record',
      paymentData: PAYMENT_DATA,
      location: PAYMENT_STATUS_ROUTE,
    });
  });

  test('only SIGNATURE_KEYS are signed: an unsigned field may change', () => {
    expect(
      planCheckoutReturn({
        data: { ...PAYMENT_DATA, message: 'tampered' },
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }).action,
    ).toBe('record');
  });

  test('a signed field change is forbidden', () => {
    expect(
      planCheckoutReturn({
        data: { ...PAYMENT_DATA, totalAmount: 1 },
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'forbidden', reason: 'invalid-signature' });
  });

  test('a missing checksum is forbidden', () => {
    const { advanceResponseChecksum: _checksum, ...withoutChecksum } = PAYMENT_DATA;
    expect(
      planCheckoutReturn({
        data: withoutChecksum,
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'forbidden', reason: 'missing-signature' });
  });

  test('an error return with a valid access token records empty data', () => {
    // test_process_empty_payment_data_on_cancellation asserts _record({}).
    expect(
      planCheckoutReturn({
        data: PAYMENT_DATA,
        errorAccessToken: 'access-token',
        expectedAccessToken: 'access-token',
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({
      action: 'record',
      paymentData: {},
      location: PAYMENT_STATUS_ROUTE,
    });
  });

  test('an error return with an invalid access token is forbidden', () => {
    expect(
      planCheckoutReturn({
        data: PAYMENT_DATA,
        errorAccessToken: 'access-token',
        expectedAccessToken: 'other-token',
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'forbidden', reason: 'invalid-access-token' });
  });

  test('no matching transaction only redirects', () => {
    expect(
      planCheckoutReturn({
        data: PAYMENT_DATA,
        transactionReference: null,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'redirect', location: PAYMENT_STATUS_ROUTE });
  });
});

describe('nuvei_webhook (controllers/main.py:53-71)', () => {
  test('a valid notification records the data and acknowledges', () => {
    expect(
      planWebhook({
        data: PAYMENT_DATA,
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({
      action: 'record',
      paymentData: PAYMENT_DATA,
      body: 'OK',
    });
  });

  test('an unknown transaction is still acknowledged', () => {
    expect(
      planWebhook({ data: PAYMENT_DATA, transactionReference: null, secretKey: SECRET_KEY }),
    ).toEqual({ action: 'acknowledge', body: 'OK' });
  });

  test('an invalid checksum is forbidden', () => {
    expect(
      planWebhook({
        data: { ...PAYMENT_DATA, currency: 'EUR' },
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'forbidden', reason: 'invalid-signature' });
  });

  test('a missing checksum is forbidden', () => {
    const { advanceResponseChecksum: _checksum, ...withoutChecksum } = PAYMENT_DATA;
    expect(
      planWebhook({
        data: withoutChecksum,
        transactionReference: REFERENCE,
        secretKey: SECRET_KEY,
      }),
    ).toEqual({ action: 'forbidden', reason: 'missing-signature' });
  });
});

describe('the incoming signature the controller verifies', () => {
  test('the fixture checksum is the signature of the fixture data', () => {
    expect(calculateSignature(PAYMENT_DATA, SECRET_KEY, true)).toBe(PAYMENT_DATA_SIGNATURE);
  });

  test('check_access_token requires both tokens and equality', () => {
    expect(checkAccessToken('token', 'token')).toBe(true);
    expect(checkAccessToken('token', 'other')).toBe(false);
    expect(checkAccessToken(null, 'token')).toBe(false);
    expect(checkAccessToken('token', null)).toBe(false);
  });
});
