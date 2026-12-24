import { describe, expect, test } from 'bun:test';

import {
  prepareBillingAddressPayload,
  prepareCustomerPayload,
  preparePaymentRequestPayload,
} from '@odoo/addon-payment-mollie';
import type { BillingPartner, PaymentRequestInput } from '@odoo/addon-payment-mollie';

// Ported from payment_mollie/tests/test_mollie.py and the payload source in
// payment_mollie/models/payment_transaction.py.
const partner: BillingPartner = {
  name: 'Norbert Buyer',
  email: 'norbert.buyer@example.com',
  address: 'Huge Street 2/543',
  zip: '1000',
  city: 'Sin City',
  country: { code: 'BE' },
};

const base: PaymentRequestInput = {
  reference: 'Test Transaction',
  amount: 1111.11,
  currency: { name: 'EUR', decimalPlaces: 2 },
  lang: 'en_US',
  paymentMethodCode: 'card',
  baseUrl: 'http://localhost:8069',
  partner,
  sequence: { type: 'oneoff' },
};

describe('preparePaymentRequestPayload', () => {
  test('test_payment_request_payload_values', () => {
    const payload = preparePaymentRequestPayload(base);
    expect(payload.amount).toEqual({ currency: 'EUR', value: '1111.11' });
    expect(payload.billingAddress).toEqual({
      givenName: 'Norbert',
      familyName: 'Buyer',
      streetAndNumber: 'Huge Street 2/543',
      postalCode: '1000',
      city: 'Sin City',
      country: 'BE',
      email: 'norbert.buyer@example.com',
    });
    expect(payload.lines[0].totalAmount).toEqual({ currency: 'EUR', value: '1111.11' });
    expect(payload.description).toBe('Test Transaction');
  });

  test('the common payload fields', () => {
    const payload = preparePaymentRequestPayload(base);
    expect(payload.locale).toBe('en_US');
    expect(payload.method).toEqual(['creditcard']);
    expect(payload.redirectUrl).toBe(
      'http://localhost:8069/payment/mollie/return?ref=Test Transaction',
    );
    expect(payload.webhookUrl).toBe(
      'http://localhost:8069/payment/mollie/webhook?ref=Test Transaction',
    );
    expect(payload.lines).toEqual([
      {
        description: 'Odoo purchase',
        quantity: 1,
        unitPrice: { currency: 'EUR', value: '1111.11' },
        totalAmount: { currency: 'EUR', value: '1111.11' },
      },
    ]);
    expect(payload.sequenceType).toBe('oneoff');
  });

  test('test_payload_preparation_in_payment_with_tokenize', () => {
    const payload = preparePaymentRequestPayload({
      ...base,
      sequence: { type: 'first', customerId: 'cst_test987' },
    });
    expect(payload.sequenceType).toBe('first');
    expect(payload.customerId).toBe('cst_test987');
    expect('mandateId' in payload).toBe(false);
  });

  test('test_payload_preparation_in_payment_with_token', () => {
    const payload = preparePaymentRequestPayload({
      ...base,
      sequence: {
        type: 'recurring',
        customerId: 'cst_test987',
        mandateId: 'provider Ref (TEST)',
      },
    });
    expect(payload.sequenceType).toBe('recurring');
    expect(payload.customerId).toBe('cst_test987');
    expect(payload.mandateId).toBe('provider Ref (TEST)');
    expect('method' in payload).toBe(false);
  });

  test('test_payload_preparation_in_oneoff_payment', () => {
    expect(preparePaymentRequestPayload(base).sequenceType).toBe('oneoff');
  });

  test('the locale falls back to en_US', () => {
    expect(preparePaymentRequestPayload({ ...base, lang: 'xx_XX' }).locale).toBe('en_US');
    expect(preparePaymentRequestPayload({ ...base, lang: null }).locale).toBe('en_US');
    expect(preparePaymentRequestPayload({ ...base, lang: 'fr_FR' }).locale).toBe('fr_FR');
  });

  test('a mapped payment method uses the Mollie code', () => {
    expect(
      preparePaymentRequestPayload({ ...base, paymentMethodCode: 'sepa_direct_debit' }).method,
    ).toEqual(['directdebit']);
    expect(preparePaymentRequestPayload({ ...base, paymentMethodCode: 'ideal' }).method).toEqual([
      'ideal',
    ]);
  });

  test('minor units override the currency decimal places', () => {
    const payload = preparePaymentRequestPayload({
      ...base,
      currency: { name: 'JPY', decimalPlaces: 2, minorUnits: 0 },
    });
    expect(payload.amount).toEqual({ currency: 'JPY', value: '1111' });
  });
});

describe('prepareBillingAddressPayload', () => {
  test('test_incomplete_billing_address_not_sent', () => {
    expect(prepareBillingAddressPayload({ ...partner, zip: '' })).toEqual({
      givenName: 'Norbert',
      familyName: 'Buyer',
      email: 'norbert.buyer@example.com',
    });
  });

  test('a missing country is not sent', () => {
    expect(prepareBillingAddressPayload({ ...partner, country: null })).toEqual({
      givenName: 'Norbert',
      familyName: 'Buyer',
      email: 'norbert.buyer@example.com',
    });
  });

  test('a missing email becomes the empty string', () => {
    expect(prepareBillingAddressPayload({ ...partner, email: null }).email).toBe('');
  });
});

describe('prepareCustomerPayload', () => {
  test('_mollie_create_customer sends the partner name and email', () => {
    expect(prepareCustomerPayload('Norbert Buyer', 'norbert.buyer@example.com')).toEqual({
      name: 'Norbert Buyer',
      email: 'norbert.buyer@example.com',
    });
    expect(prepareCustomerPayload('Norbert Buyer', null)).toEqual({
      name: 'Norbert Buyer',
      email: null,
    });
  });
});
