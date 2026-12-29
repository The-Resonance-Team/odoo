import { describe, expect, test } from 'bun:test';

import {
  buildRenderingValues,
  decideTransactionState,
  extractAmountData,
  extractReference,
  preparePaymentRequestPayload,
  prepareReferencePrefix,
} from '@odoo/addon-payment-paymob';
import type { PaymobCurrency } from '@odoo/addon-payment-paymob';

// Expectations from odoo-old/addons/payment_paymob/models/payment_transaction.py
// (Odoo 20 @ 67611077d3ee) and payment/tests.

const EGP: PaymobCurrency = { name: 'EGP', decimalPlaces: 2 };
const OMR: PaymobCurrency = { name: 'OMR', decimalPlaces: 3 };
const NOW = new Date(Date.UTC(2025, 3, 1, 17, 29, 16));

describe('_compute_reference (:18-39)', () => {
  test('Paymob prefixes are singularized with the UTC datetime', () => {
    expect(prepareReferencePrefix({ providerCode: 'paymob', prefix: 'INV/2025', now: NOW })).toBe(
      'INV/2025-20250401172916',
    );
    expect(
      prepareReferencePrefix({
        providerCode: 'paymob',
        prefix: '',
        computedPrefix: 'SO123',
        now: NOW,
      }),
    ).toBe('SO123-20250401172916');
    expect(prepareReferencePrefix({ providerCode: 'paymob', prefix: null, now: NOW })).toBe(
      'tx-20250401172916',
    );
  });

  test('the separator is a parameter', () => {
    expect(
      prepareReferencePrefix({
        providerCode: 'paymob',
        prefix: 'TX',
        separator: '.',
        now: NOW,
      }),
    ).toBe('TX.20250401172916');
  });

  test('another provider keeps its prefix untouched', () => {
    expect(prepareReferencePrefix({ providerCode: 'stripe', prefix: 'INV', now: NOW })).toBe('INV');
    expect(prepareReferencePrefix({ providerCode: 'stripe', prefix: null, now: NOW })).toBeNull();
  });
});

describe('_paymob_prepare_payment_request_payload (:75-115)', () => {
  test('the full intention payload', () => {
    expect(
      preparePaymentRequestPayload({
        reference: 'TX/2025/0001',
        amount: 100.5,
        currency: EGP,
        isLive: false,
        paymentMethodCode: 'card',
        baseUrl: 'http://localhost:8069',
        partnerName: 'John Doe',
        partnerEmail: 'john@example.com',
        partnerAddress: '1 Main St',
        partnerStateName: 'Cairo',
        partnerPhone: '+20 100 200',
        partnerCountryCode: 'EG',
      }),
    ).toEqual({
      special_reference: 'TX/2025/0001',
      amount: 10050,
      currency: 'EGP',
      payment_methods: ['cardtest'],
      notification_url: 'http://localhost:8069/payment/paymob/webhook',
      redirection_url: 'http://localhost:8069/payment/paymob/return',
      billing_data: {
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        street: '1 Main St',
        state: 'Cairo',
        phone_number: '+20100200',
        country: 'EG',
      },
    });
  });

  test('a live Oman Net transaction requests Oman Net and Card', () => {
    const payload = preparePaymentRequestPayload({
      reference: 'TX1',
      amount: 1,
      currency: EGP,
      isLive: true,
      paymentMethodCode: 'omannet',
      baseUrl: 'http://localhost:8069/',
      partnerName: 'Cher',
    });
    expect(payload.payment_methods).toEqual(['omannetlive', 'cardlive']);
    expect(payload.notification_url).toBe('http://localhost:8069/payment/paymob/webhook');
  });

  test('a one-word partner name is a first name, missing values are empty', () => {
    const payload = preparePaymentRequestPayload({
      reference: 'TX2',
      amount: 1,
      currency: EGP,
      isLive: false,
      paymentMethodCode: 'card',
      baseUrl: 'http://localhost:8069',
      partnerName: 'Cher',
    });
    expect(payload.billing_data).toEqual({
      first_name: 'Cher',
      last_name: '',
      email: '',
      street: '',
      state: '',
      phone_number: '',
      country: '',
    });
  });

  test('several given names keep all but the last word as first name', () => {
    const payload = preparePaymentRequestPayload({
      reference: 'TX3',
      amount: 1,
      currency: EGP,
      isLive: false,
      paymentMethodCode: 'card',
      baseUrl: 'http://localhost:8069',
      partnerName: 'John Ronald Reuel Tolkien',
    });
    expect(payload.billing_data.first_name).toBe('John Ronald Reuel');
    expect(payload.billing_data.last_name).toBe('Tolkien');
  });

  test('minor units truncate towards zero with the float epsilon', () => {
    const minor = (amount: number, currency: PaymobCurrency): number =>
      preparePaymentRequestPayload({
        reference: 'TX',
        amount,
        currency,
        isLive: false,
        paymentMethodCode: 'card',
        baseUrl: 'http://localhost:8069',
        partnerName: 'A B',
      }).amount;
    expect(minor(1.999, EGP)).toBe(199); // 199.9 floors.
    expect(minor(0.29, EGP)).toBe(29); // 28.999999999999996 + epsilon.
    expect(minor(4.725, OMR)).toBe(4725);
  });
});

describe('_get_specific_rendering_values (:42-72)', () => {
  test('the intention gives the provider reference and redirect values', () => {
    expect(
      buildRenderingValues({
        paymobUrl: 'https://accept.paymob.com',
        publicKey: 'pk',
        intention: { intention_order_id: '123', client_secret: 'secret' },
      }),
    ).toEqual({
      providerReference: '123',
      apiUrl: 'https://accept.paymob.com/unifiedcheckout/',
      httpMethod: 'get',
      urlParams: { publicKey: 'pk', clientSecret: 'secret' },
    });
  });

  test('a missing client secret stays null', () => {
    const values = buildRenderingValues({
      paymobUrl: 'https://accept.paymob.com',
      publicKey: 'pk',
      intention: { intention_order_id: '123' },
    });
    expect(values.urlParams.clientSecret).toBeNull();
  });
});

describe('_extract_reference (:118-122)', () => {
  test('Paymob reads merchant_order_id, others delegate', () => {
    expect(extractReference('paymob', { merchant_order_id: 'REF' })).toBe('REF');
    expect(extractReference('paymob', {})).toBeNull();
    expect(extractReference('stripe', { merchant_order_id: 'REF' })).toBeNull();
  });
});

describe('_apply_updates (:125-139)', () => {
  test('pending wins over success', () => {
    expect(decideTransactionState({ pending: 'true', success: 'true' })).toEqual({
      state: 'pending',
    });
  });

  test('success is done', () => {
    expect(decideTransactionState({ pending: 'false', success: 'true' })).toEqual({
      state: 'done',
    });
  });

  test("anything else is an error carrying Paymob's message", () => {
    expect(
      decideTransactionState({ pending: 'false', success: 'false', 'data.message': 'Declined' }),
    ).toEqual({ state: 'error', message: 'Reason: Declined' });
    expect(decideTransactionState({})).toEqual({ state: 'error', message: 'Reason: None' });
  });
});

describe('_extract_amount_data (:142-157)', () => {
  test('the amount is the cents value in major units', () => {
    expect(
      extractAmountData(
        { amount_cents: '111111', currency: 'EGP', 'source_data.sub_type': 'MasterCard' },
        EGP,
      ),
    ).toEqual({ amount: 1111.11, currencyCode: 'EGP', precisionDigits: null });
  });

  test('Visa on OMR reports the two decimals Paymob charges', () => {
    // The payment core rounds the transaction amount DOWN to precisionDigits,
    // so 4.725 OMR validates against the 4.72 OMR Paymob charged (Odoo test
    // test_visa_payment_rounded_to_supported_decimals_is_accepted).
    expect(
      extractAmountData(
        { amount_cents: '4720', currency: 'OMR', 'source_data.sub_type': 'Visa' },
        OMR,
      ),
    ).toEqual({ amount: 4.72, currencyCode: 'OMR', precisionDigits: 2 });
  });

  test('a non-Visa card keeps the currency decimals', () => {
    expect(
      extractAmountData(
        { amount_cents: '4720', currency: 'OMR', 'source_data.sub_type': 'MasterCard' },
        OMR,
      ).precisionDigits,
    ).toBeNull();
  });

  test('a missing or non-numeric amount raises like float()', () => {
    expect(() => extractAmountData({}, EGP)).toThrow();
    expect(() => extractAmountData({ amount_cents: 'abc' }, EGP)).toThrow();
  });
});
