import { describe, expect, test } from 'bun:test';

import { buildCustomerPayload, buildPaymentIntentPayload, buildRefundPayload } from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_transaction.py:124-200.

const USD = { name: 'USD', decimalPlaces: 2 };
const now = new Date('2026-02-13T15:08:21Z');

describe('buildPaymentIntentPayload (payment_transaction.py:124-178)', () => {
  test('a direct payment builds the base payload and the customer', () => {
    expect(
      buildPaymentIntentPayload({
        amount: 12.34,
        currency: USD,
        reference: 'TX1',
        captureManually: false,
        paymentMethodCode: 'card',
        operation: 'online_direct',
        customerId: 'cus_1',
        tokenize: false,
        shippingAddress: { 'shipping[name]': 'Alice' },
      }),
    ).toEqual({
      amount: 1234,
      currency: 'usd',
      description: 'TX1',
      capture_method: 'automatic',
      'payment_method_types[]': 'card',
      'expand[]': 'payment_method',
      'shipping[name]': 'Alice',
      customer: 'cus_1',
    });
  });

  test('manual capture and the primary payment method code override', () => {
    const payload = buildPaymentIntentPayload({
      amount: 1,
      currency: USD,
      reference: 'TX1',
      captureManually: true,
      paymentMethodCode: 'acss_direct_debit',
      primaryPaymentMethodCode: 'card',
      operation: 'online_direct',
      customerId: 'cus_1',
      tokenize: false,
    });
    expect(payload.capture_method).toBe('manual');
    expect(payload['payment_method_types[]']).toBe('card');
  });

  test('ACSS direct payments add mandate options', () => {
    const payload = buildPaymentIntentPayload({
      amount: 1,
      currency: USD,
      reference: 'TX1',
      captureManually: false,
      paymentMethodCode: 'acss_direct_debit',
      operation: 'online_direct',
      customerId: 'cus_1',
      tokenize: false,
    });
    expect(payload['payment_method_options[acss_debit][mandate_options][payment_schedule]']).toBe(
      'sporadic',
    );
    expect(payload['payment_method_options[acss_debit][mandate_options][transaction_type]']).toBe(
      'business',
    );
  });

  test('tokenizing a direct payment sets future usage and Indian mandates', () => {
    const payload = buildPaymentIntentPayload({
      amount: 1,
      currency: USD,
      reference: 'TX1',
      captureManually: false,
      paymentMethodCode: 'card',
      operation: 'online_direct',
      customerId: 'cus_1',
      tokenize: true,
      now,
    });
    expect(payload.setup_future_usage).toBe('off_session');
    expect(payload['payment_method_options[card][mandate_options][amount]']).toBe(1500000);
    expect(payload['payment_method_options[card][mandate_options][currency]']).toBeUndefined();
  });

  test('a token payment confirms off-session with the token data', () => {
    const payload = buildPaymentIntentPayload({
      amount: 1,
      currency: USD,
      reference: 'TX1',
      captureManually: false,
      paymentMethodCode: 'acss_direct_debit',
      operation: 'online_token',
      token: { providerRef: 'cus_9', stripePaymentMethod: 'pm_9', stripeMandate: null },
    });
    expect(payload).toMatchObject({
      confirm: true,
      customer: 'cus_9',
      off_session: true,
      payment_method: 'pm_9',
      mandate: null,
    });
    expect(
      payload['payment_method_options[acss_debit][mandate_options][payment_schedule]'],
    ).toBeUndefined();
  });
});

describe('buildCustomerPayload (payment_transaction.py:181-200)', () => {
  test('builds the partner payload and truncates the phone', () => {
    expect(
      buildCustomerPayload({
        id: 7,
        name: 'Alice',
        city: 'Paris',
        countryCode: 'FR',
        street: '1 rue de Paris',
        zip: '75001',
        stateName: 'Ile-de-France',
        email: 'alice@example.com',
        phone: '+33601020304050607089',
      }),
    ).toEqual({
      'address[city]': 'Paris',
      'address[country]': 'FR',
      'address[line1]': '1 rue de Paris',
      'address[postal_code]': '75001',
      'address[state]': 'Ile-de-France',
      description: 'Odoo Partner: Alice (id: 7)',
      email: 'alice@example.com',
      name: 'Alice',
      phone: '+3360102030405060708',
    });
  });

  test('empty optional values become null', () => {
    const payload = buildCustomerPayload({
      id: 1,
      name: 'Bob',
      city: null,
      countryCode: null,
      street: null,
      zip: null,
      stateName: null,
      email: '',
      phone: '',
    });
    expect(payload['address[city]']).toBeNull();
    expect(payload.email).toBeNull();
    expect(payload.phone).toBeNull();
  });
});

describe('buildRefundPayload (payment_transaction.py:240-266)', () => {
  test('inverts the negative refund amount into minor units', () => {
    expect(
      buildRefundPayload({ paymentIntentReference: 'pi_1', amount: -12.34, currency: USD }),
    ).toEqual({ payment_intent: 'pi_1', amount: 1234 });
  });
});
