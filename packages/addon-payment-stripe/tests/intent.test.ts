import { describe, expect, test } from 'bun:test';

import {
  buildMandateOptions,
  buildSetupIntentPayload,
  buildSpecificProcessingValues,
  mapPaymentMethodType,
  planStripeIntentCreation,
} from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_transaction.py:21-237.

const USD = { name: 'USD', decimalPlaces: 2 };
const now = new Date('2026-02-13T15:08:21Z');
const nowTimestamp = Math.round(now.getTime() / 1000);

describe('planStripeIntentCreation (payment_transaction.py:60-88)', () => {
  test('validation creates a SetupIntent', () => {
    expect(planStripeIntentCreation('validation')).toEqual({
      endpoint: 'setup_intents',
      offline: false,
      idempotencyKeyScope: null,
    });
  });

  test('other operations create a PaymentIntent, offline marked and keyed', () => {
    expect(planStripeIntentCreation('online_direct')).toEqual({
      endpoint: 'payment_intents',
      offline: false,
      idempotencyKeyScope: 'payment_intents',
    });
    expect(planStripeIntentCreation('offline')).toEqual({
      endpoint: 'payment_intents',
      offline: true,
      idempotencyKeyScope: 'payment_intents',
    });
  });
});

describe('mapPaymentMethodType (const.py:20-30)', () => {
  test('maps known codes and keeps unknown ones', () => {
    expect(mapPaymentMethodType('sepa_direct_debit')).toBe('sepa_debit');
    expect(mapPaymentMethodType('card')).toBe('card');
  });
});

describe('buildSpecificProcessingValues (payment_transaction.py:21-40)', () => {
  test('returns the client secret and the return URL with the reference', () => {
    expect(
      buildSpecificProcessingValues({
        clientSecret: 'pi_1_secret',
        baseUrl: 'http://localhost:8069',
        reference: 'TX/2026/1',
      }),
    ).toEqual({
      client_secret: 'pi_1_secret',
      return_url: 'http://localhost:8069/payment/stripe/return?reference=TX%2F2026%2F1',
    });
  });

  test('a missing intent yields an empty secret', () => {
    expect(
      buildSpecificProcessingValues({
        clientSecret: null,
        baseUrl: 'http://localhost:8069',
        reference: 'TX1',
      }).client_secret,
    ).toBe('');
  });
});

describe('buildMandateOptions (payment_transaction.py:203-237)', () => {
  test('defaults to a maximum of 15,000 minor units starting now', () => {
    expect(
      buildMandateOptions({
        reference: 'TX1',
        operation: 'validation',
        currencyName: 'USD',
        currency: USD,
        now,
      }),
    ).toEqual({
      'payment_method_options[card][mandate_options][reference]': 'TX1',
      'payment_method_options[card][mandate_options][amount_type]': 'maximum',
      'payment_method_options[card][mandate_options][amount]': 1500000,
      'payment_method_options[card][mandate_options][start_date]': nowTimestamp,
      'payment_method_options[card][mandate_options][interval]': 'sporadic',
      'payment_method_options[card][mandate_options][supported_types][]': 'india',
      'payment_method_options[card][mandate_options][currency]': 'usd',
    });
  });

  test('uses the given amount, end date and recurrence', () => {
    const end = new Date('2026-03-13T15:08:21Z');
    const options = buildMandateOptions({
      reference: 'TX1',
      operation: 'online_direct',
      currencyName: 'USD',
      currency: USD,
      mandateValues: {
        amount: 100.5,
        startDatetime: new Date('2026-02-14T00:00:00Z'),
        endDatetime: end,
        recurrenceUnit: 'month',
        recurrenceDuration: 3,
      },
      now,
    });
    expect(options['payment_method_options[card][mandate_options][amount]']).toBe(10050);
    expect(options['payment_method_options[card][mandate_options][start_date]']).toBe(
      Math.round(new Date('2026-02-14T00:00:00Z').getTime() / 1000),
    );
    expect(options['payment_method_options[card][mandate_options][end_date]']).toBe(
      Math.round(end.getTime() / 1000),
    );
    expect(options['payment_method_options[card][mandate_options][interval]']).toBe('month');
    expect(options['payment_method_options[card][mandate_options][interval_count]']).toBe(3);
    expect(options['payment_method_options[card][mandate_options][currency]']).toBeUndefined();
  });
});

describe('buildSetupIntentPayload (payment_transaction.py:104-121)', () => {
  test('maps the payment method and adds Indian mandate options', () => {
    expect(
      buildSetupIntentPayload({
        customerId: 'cus_1',
        reference: 'TX1',
        paymentMethodCode: 'sepa_direct_debit',
        currencyName: 'USD',
        currency: USD,
        now,
      }),
    ).toEqual({
      customer: 'cus_1',
      description: 'TX1',
      'payment_method_types[]': 'sepa_debit',
      'payment_method_options[card][mandate_options][reference]': 'TX1',
      'payment_method_options[card][mandate_options][amount_type]': 'maximum',
      'payment_method_options[card][mandate_options][amount]': 1500000,
      'payment_method_options[card][mandate_options][start_date]': nowTimestamp,
      'payment_method_options[card][mandate_options][interval]': 'sporadic',
      'payment_method_options[card][mandate_options][supported_types][]': 'india',
      'payment_method_options[card][mandate_options][currency]': 'usd',
    });
  });

  test('a non-Indian currency has no mandate options', () => {
    expect(
      buildSetupIntentPayload({
        customerId: 'cus_1',
        reference: 'TX1',
        paymentMethodCode: 'card',
        currencyName: 'AUD',
        currency: { name: 'AUD', decimalPlaces: 2 },
      }),
    ).toEqual({ customer: 'cus_1', description: 'TX1', 'payment_method_types[]': 'card' });
  });
});
