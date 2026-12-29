import { describe, expect, test } from 'bun:test';

import {
  capturePayload,
  customerPayload,
  getSpecificProcessingValues,
  phoneValidationErrorMessage,
  prepareOrderPayload,
  recurringPaymentPayload,
  referencePrefix,
  refundPayload,
  retryGuardCutoff,
  retryGuardDomain,
  retryGuardErrorMessage,
  validatePhoneNumber,
  voidErrorMessage,
} from '@odoo/addon-payment-razorpay';

const inr = { name: 'INR', decimalPlaces: 2 };
const reference = 'Test Transaction';

// payment_transaction.py and the addon's transaction tests.
describe('_get_specific_processing_values', () => {
  const base = {
    providerCode: 'razorpay',
    operation: 'online_direct',
    tokenize: false,
    paymentMethodCode: 'card',
    keyId: 'rzp_123',
    publicToken: null,
    customerId: 'cust_123',
    orderId: 'order_789',
    baseUrl: 'https://example.com',
    reference,
  };

  test('another provider delegates', () => {
    expect(getSpecificProcessingValues({ ...base, providerCode: 'stripe' })).toBeNull();
  });

  test('token and offline operations have no specific values', () => {
    expect(getSpecificProcessingValues({ ...base, operation: 'online_token' })).toEqual({});
    expect(getSpecificProcessingValues({ ...base, operation: 'offline' })).toEqual({});
  });

  test('direct payments return the Razorpay values', () => {
    expect(getSpecificProcessingValues(base)).toEqual({
      razorpay_key_id: 'rzp_123',
      razorpay_public_token: null,
      razorpay_customer_id: 'cust_123',
      is_tokenize_request: false,
      razorpay_order_id: 'order_789',
    });
  });

  test('redirected payment methods get a callback URL', () => {
    expect(getSpecificProcessingValues({ ...base, paymentMethodCode: 'fpx' })).toMatchObject({
      callback_url: 'https://example.com/payment/razorpay/return?reference=Test+Transaction',
    });
  });
});

describe('customer payload', () => {
  test('commas become spaces and the name is cut to 50 code points', () => {
    expect(
      customerPayload({ name: 'Norbert, Buyer', email: 'n@example.com', phone: '+32' }),
    ).toEqual({
      name: 'Norbert  Buyer',
      email: 'n@example.com',
      contact: '+32',
      fail_existing: '0',
    });
    expect(customerPayload({ name: 'a'.repeat(60), email: null, phone: '' }).name).toHaveLength(50);
  });
});

describe('phone validation', () => {
  test('a missing phone is an error only when tokenizing', () => {
    const formatPhone = (phone: string) => phone;
    expect(validatePhoneNumber({ phone: null, tokenize: true, formatPhone })).toEqual({
      ok: false,
      error: 'missing',
    });
    expect(validatePhoneNumber({ phone: null, tokenize: false, formatPhone })).toEqual({
      ok: true,
      phone: '',
    });
  });

  test('a formatter failure is the invalid error', () => {
    expect(
      validatePhoneNumber({
        phone: '123',
        tokenize: false,
        formatPhone: () => {
          throw new Error('invalid number');
        },
      }),
    ).toEqual({ ok: false, error: 'invalid' });
    expect(
      validatePhoneNumber({ phone: '123', tokenize: true, formatPhone: (p) => `+${p}` }),
    ).toEqual({ ok: true, phone: '+123' });
  });

  test('the messages are the Odoo error texts', () => {
    expect(phoneValidationErrorMessage('missing')).toBe('The phone number is missing.');
    expect(phoneValidationErrorMessage('invalid')).toBe('The phone number is invalid.');
  });
});

describe('_razorpay_prepare_order_payload (the Odoo payload test)', () => {
  const query = {
    amount: 1111.11,
    currency: inr,
    reference,
    paymentMethodCode: 'card',
    customerId: 'cust_123',
    captureManually: false,
  };

  test('no item is missing for a direct payment', () => {
    expect(prepareOrderPayload({ ...query, operation: 'online_direct', tokenize: false })).toEqual({
      amount: 111111,
      currency: 'INR',
      notes: { reference },
      customer_id: 'cust_123',
      method: 'card',
    });
  });

  test('the token block for a tokenized direct payment', () => {
    const now = new Date(2024, 0, 15, 10, 30, 15);
    expect(
      prepareOrderPayload({
        ...query,
        operation: 'online_direct',
        tokenize: true,
        mandateMaxAmount: 1000000,
        now,
      }),
    ).toEqual({
      amount: 111111,
      currency: 'INR',
      notes: { reference },
      customer_id: 'cust_123',
      method: 'card',
      token: {
        max_amount: 100000000,
        expire_at: Math.floor(new Date(2034, 0, 15, 10, 30, 15).getTime() / 1000),
        frequency: 'as_presented',
      },
    });
  });

  test('subsequent payments set payment_capture instead of a customer', () => {
    expect(prepareOrderPayload({ ...query, operation: 'online_token', tokenize: false })).toEqual({
      amount: 111111,
      currency: 'INR',
      notes: { reference },
      method: 'card',
      payment_capture: true,
    });
  });

  test('manual capture adds the payment block', () => {
    expect(
      prepareOrderPayload({
        ...query,
        operation: 'online_token',
        tokenize: false,
        captureManually: true,
      }),
    ).toMatchObject({
      payment_capture: false,
      payment: {
        capture: 'manual',
        capture_options: { manual_expiry_period: 7200, refund_speed: 'normal' },
      },
    });
  });

  test('fallback methods are not sent to the orders API', () => {
    const payload = prepareOrderPayload({
      ...query,
      paymentMethodCode: 'fpx',
      operation: 'online_direct',
      tokenize: false,
    });
    expect('method' in payload).toBe(false);
  });

  test('tokenizing requires the mandate amount and the clock', () => {
    expect(() =>
      prepareOrderPayload({ ...query, operation: 'online_direct', tokenize: true }),
    ).toThrow('mandateMaxAmount and now are required when tokenizing');
  });
});

describe('recurring, refund and capture payloads', () => {
  test('the recurring payload splits the token provider reference', () => {
    expect(
      recurringPaymentPayload({
        email: 'n@example.com',
        contact: '+32',
        orderAmount: 111111,
        orderId: 'order_789',
        currencyName: 'INR',
        tokenProviderRef: 'cust_123,token_404',
        reference,
      }),
    ).toEqual({
      email: 'n@example.com',
      contact: '+32',
      amount: 111111,
      currency: 'INR',
      order_id: 'order_789',
      customer_id: 'cust_123',
      token: 'token_404',
      description: reference,
      recurring: '1',
    });
  });

  test('a malformed token provider reference fails like tuple unpacking', () => {
    const input = {
      email: null,
      contact: null,
      orderAmount: 1,
      orderId: 'o',
      currencyName: 'INR',
      reference,
    };
    expect(() => recurringPaymentPayload({ ...input, tokenProviderRef: 'cust_123' })).toThrow();
    expect(() => recurringPaymentPayload({ ...input, tokenProviderRef: 'a,b,c' })).toThrow();
  });

  test('the refund payload negates the (negative) transaction amount', () => {
    expect(refundPayload({ amount: -1111.11, currency: inr, reference })).toEqual({
      amount: 111111,
      notes: { reference },
    });
  });

  test('the capture payload', () => {
    expect(
      capturePayload({ amount: 1111.11, currency: { name: 'EUR', decimalPlaces: 2 } }),
    ).toEqual({
      amount: 111111,
      currency: 'EUR',
    });
  });

  test('voiding is not supported', () => {
    expect(voidErrorMessage()).toBe(
      "Transactions processed by Razorpay can't be manually voided from Odoo.",
    );
  });
});

describe('the token retry guard', () => {
  test('the reference prefix is everything before the last dash', () => {
    expect(referencePrefix('INV123-1')).toBe('INV123');
    expect(referencePrefix('INV-123-1')).toBe('INV-123');
    expect(referencePrefix('INV123')).toBe('INV123');
    expect(referencePrefix('INV123-')).toBe('INV123');
  });

  test('the cutoff is 36 hours before now', () => {
    const now = new Date(2024, 0, 2, 12, 0, 0);
    expect(retryGuardCutoff(now)).toEqual(new Date(2024, 0, 1, 0, 0, 0));
  });

  test('the domain mirrors the Odoo search', () => {
    const cutoff = new Date(2024, 0, 1, 0, 0, 0);
    expect(
      retryGuardDomain({ tokenId: 4, referencePrefix: 'INV123', cutoff, excludeId: 9 }),
    ).toEqual([
      ['provider_code', '=', 'razorpay'],
      ['state', '=', 'pending'],
      ['token_id', '=', 4],
      ['operation', 'in', ['online_token', 'offline']],
      ['reference', '=like', 'INV123%'],
      ['create_date', '>=', cutoff],
      ['id', '!=', 9],
    ]);
  });

  test('the error message names the earlier payment', () => {
    expect(retryGuardErrorMessage('INV123')).toBe(
      'Your last payment INV123 will soon be processed. Please wait up to 24 hours before ' +
        'trying again, or use another payment method.',
    );
  });
});
