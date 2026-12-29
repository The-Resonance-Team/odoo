import { describe, expect, test } from 'bun:test';

import {
  extractAmountData,
  extractReference,
  extractTokenValues,
  getRenderingValues,
  getTransactionStatusUpdate,
  resolvePaymentMethodCode,
} from '@odoo/addon-payment-mollie';

// Ported from payment_mollie/tests/test_mollie.py and
// payment_mollie/models/payment_transaction.py.
describe('getRenderingValues', () => {
  test('_get_specific_rendering_values uses the checkout URL as a GET form', () => {
    const checkoutUrl = 'https://www.mollie.com/checkout/select-method/abc?method=bancontact';
    expect(getRenderingValues(checkoutUrl)).toEqual({
      api_url: checkoutUrl,
      http_method: 'get',
      url_params: { method: 'bancontact' },
    });
  });

  test('no query string means no params', () => {
    expect(
      getRenderingValues('https://www.mollie.com/checkout/select-method/abc').url_params,
    ).toEqual({});
  });
});

describe('extractReference', () => {
  test('_extract_reference reads ref from the payment data', () => {
    expect(extractReference({ ref: 'Test Transaction', id: 'tr_ABCxyz0123' })).toBe(
      'Test Transaction',
    );
    expect(extractReference({ id: 'tr_ABCxyz0123' })).toBeUndefined();
  });
});

describe('resolvePaymentMethodCode', () => {
  test('maps Mollie method codes back to Odoo codes', () => {
    expect(resolvePaymentMethodCode({ method: 'directdebit' })).toBe('sepa_direct_debit');
    expect(resolvePaymentMethodCode({ method: 'banktransfer' })).toBe('bank_transfer');
    expect(resolvePaymentMethodCode({ method: 'ideal' })).toBe('ideal');
  });

  test('a credit card uses the lowercased card label', () => {
    expect(resolvePaymentMethodCode({ method: 'creditcard', details: { cardLabel: 'Visa' } })).toBe(
      'visa',
    );
    expect(
      resolvePaymentMethodCode({ method: 'creditcard', details: { cardLabel: 'MasterCard' } }),
    ).toBe('mastercard');
  });

  test('a missing method stays empty', () => {
    expect(resolvePaymentMethodCode({})).toBe('');
    expect(resolvePaymentMethodCode({ method: 'creditcard' })).toBe('');
  });
});

describe('getTransactionStatusUpdate', () => {
  test('test_webhook_notification_confirms_transaction: paid is done', () => {
    expect(getTransactionStatusUpdate('paid')).toEqual({ state: 'done' });
  });

  test('pending and open wait', () => {
    expect(getTransactionStatusUpdate('pending')).toEqual({ state: 'pending' });
    expect(getTransactionStatusUpdate('open')).toEqual({ state: 'pending' });
  });

  test('authorized authorizes', () => {
    expect(getTransactionStatusUpdate('authorized')).toEqual({ state: 'authorized' });
  });

  test('expired, canceled and failed cancel with a message', () => {
    expect(getTransactionStatusUpdate('failed')).toEqual({
      state: 'canceled',
      message: 'Cancelled payment with status: failed',
    });
  });

  test('an unknown status is an error', () => {
    expect(getTransactionStatusUpdate('refunded')).toEqual({
      state: 'error',
      message: 'Received data with invalid payment status: refunded.',
    });
    expect(getTransactionStatusUpdate(undefined)).toEqual({
      state: 'error',
      message: 'Received data with invalid payment status: None.',
    });
  });
});

describe('extractAmountData', () => {
  test('_extract_amount_data parses the amount and currency', () => {
    expect(extractAmountData({ amount: { value: '1111.11', currency: 'EUR' } })).toEqual({
      amount: 1111.11,
      currency_code: 'EUR',
    });
  });

  test('a missing amount raises like float(None)', () => {
    expect(() => extractAmountData({})).toThrow();
  });
});

describe('extractTokenValues', () => {
  test('test_extract_token_values_maps_fields_correctly', () => {
    expect(
      extractTokenValues({
        customerId: 'cst_test987',
        details: { cardNumber: '4242' },
        mandateId: 'provider Ref (TEST)',
      }),
    ).toEqual({
      payment_details: '4242',
      provider_ref: 'provider Ref (TEST)',
      mollie_customer_id: 'cst_test987',
    });
  });

  test('keeps the last four digits of a full card number', () => {
    expect(
      extractTokenValues({
        customerId: 'cst',
        mandateId: 'mnd',
        details: { cardNumber: '4111111111111111' },
      }),
    ).toEqual({
      provider_ref: 'mnd',
      mollie_customer_id: 'cst',
      payment_details: '1111',
    });
  });

  test('no mandate or customer means an empty dict', () => {
    expect(extractTokenValues({ customerId: 'cst' })).toEqual({});
    expect(extractTokenValues({ mandateId: 'mnd' })).toEqual({});
    expect(extractTokenValues({})).toEqual({});
  });
});
