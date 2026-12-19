import { describe, expect, test } from 'bun:test';

import { buildInlineFormValues, PAYMENT_METHODS_MAPPING } from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_provider.py:317-382.

const partner = {
  name: 'Alice',
  email: 'alice@example.com',
  phone: '+33601020304',
  street: '1 rue de Paris',
  street2: 'Batiment B',
  city: 'Saint-Denis',
  stateCode: 'RE',
  countryCode: 'RE',
  zip: '97400',
};

const card = { code: 'card', supportTokenization: true };

describe('buildInlineFormValues (payment_provider.py:317-382)', () => {
  test('builds the payment element values', () => {
    const values = buildInlineFormValues({
      publishableKey: 'pk_test_123',
      amount: 12.34,
      currency: { name: 'USD', decimalPlaces: 2 },
      isValidation: false,
      partner,
      captureManually: true,
      allowTokenization: true,
      tokenizationRequired: true,
      paymentMethod: card,
    });
    expect(values).toEqual({
      publishable_key: 'pk_test_123',
      currency_name: 'usd',
      minor_amount: 1234,
      capture_method: 'manual',
      billing_details: {
        name: 'Alice',
        email: 'alice@example.com',
        phone: '+33601020304',
        address: {
          line1: '1 rue de Paris',
          line2: 'Batiment B',
          city: 'Saint-Denis',
          state: 'RE',
          country: 'RE',
          postal_code: '97400',
        },
      },
      is_tokenization_required: true,
      payment_methods_mapping: PAYMENT_METHODS_MAPPING,
    });
  });

  test('a validation uses the validation currency and keeps a zero amount', () => {
    const values = buildInlineFormValues({
      publishableKey: 'pk',
      amount: 0,
      currency: null,
      isValidation: true,
      validationCurrencyName: 'eur',
      partner,
      captureManually: false,
      allowTokenization: false,
      tokenizationRequired: false,
      paymentMethod: card,
    });
    expect(values.currency_name).toBe('eur');
    expect(values.minor_amount).toBe(0);
    expect(values.capture_method).toBe('automatic');
    expect(values.is_tokenization_required).toBe(false);
  });

  test('a missing currency serializes as false like Odoo', () => {
    const values = buildInlineFormValues({
      publishableKey: 'pk',
      amount: null,
      currency: null,
      isValidation: false,
      partner,
      captureManually: false,
      allowTokenization: true,
      tokenizationRequired: true,
      paymentMethod: card,
    });
    expect(values.currency_name).toBe(false);
    expect(values.minor_amount).toBeNull();
  });

  test('tokenization is required only when allowed, required and supported', () => {
    const base = {
      publishableKey: 'pk',
      amount: 1,
      currency: { name: 'USD', decimalPlaces: 2 },
      isValidation: false,
      partner,
      captureManually: false,
      allowTokenization: true,
      tokenizationRequired: true,
    };
    expect(
      buildInlineFormValues({
        ...base,
        paymentMethod: { code: 'card', supportTokenization: false },
      }).is_tokenization_required,
    ).toBe(false);
    expect(
      buildInlineFormValues({ ...base, allowTokenization: false, paymentMethod: card })
        .is_tokenization_required,
    ).toBe(false);
    expect(
      buildInlineFormValues({ ...base, tokenizationRequired: false, paymentMethod: card })
        .is_tokenization_required,
    ).toBe(false);
  });

  test('ACSS includes the caller-generated access token when provided', () => {
    const base = {
      publishableKey: 'pk',
      amount: 5,
      currency: { name: 'USD', decimalPlaces: 2 },
      isValidation: false,
      partner,
      captureManually: false,
      allowTokenization: false,
      tokenizationRequired: false,
      paymentMethod: { code: 'acss_direct_debit', supportTokenization: false },
    };
    expect(buildInlineFormValues({ ...base, accessToken: 'token' }).access_token).toBe('token');
    expect(buildInlineFormValues(base).access_token).toBeUndefined();
  });

  test('missing partner values become empty strings', () => {
    const values = buildInlineFormValues({
      publishableKey: 'pk',
      amount: 1,
      currency: { name: 'USD', decimalPlaces: 2 },
      isValidation: false,
      partner: {
        name: null,
        email: null,
        phone: null,
        street: null,
        street2: null,
        city: null,
        stateCode: null,
        countryCode: null,
        zip: null,
      },
      captureManually: false,
      allowTokenization: false,
      tokenizationRequired: false,
      paymentMethod: card,
    });
    expect(values.billing_details).toEqual({
      name: '',
      email: '',
      phone: '',
      address: { line1: '', line2: '', city: '', state: '', country: '', postal_code: '' },
    });
  });
});
