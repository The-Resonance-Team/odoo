import { describe, expect, test } from 'bun:test';

import {
  buildReturnUrls,
  prepareApmOrderPayload,
  preparePaymentSourcePayload,
  prepareSetupTokenPayload,
  splitPartnerName,
} from '@odoo/addon-payment-paypal';

describe('_paypal_create_setup_token', () => {
  const base = {
    brandName: 'My Co',
    returnUrl: 'https://example.com/return',
    cancelUrl: 'https://example.com/cancel',
    threeDsPolicy: 'SCA_ALWAYS' as const,
  };

  test('cards send the 3DS verification policy', () => {
    expect(prepareSetupTokenPayload({ ...base, paymentMethodCode: 'card' })).toEqual({
      payment_source: {
        card: {
          verification_method: 'SCA_ALWAYS',
          experience_context: {
            brand_name: 'My Co',
            return_url: 'https://example.com/return',
            cancel_url: 'https://example.com/cancel',
          },
        },
      },
    });
  });

  test('wallets send the merchant/consumer context without shipping', () => {
    expect(prepareSetupTokenPayload({ ...base, paymentMethodCode: 'paypal' })).toEqual({
      payment_source: {
        paypal: {
          usage_type: 'MERCHANT',
          customer_type: 'CONSUMER',
          experience_context: {
            brand_name: 'My Co',
            return_url: 'https://example.com/return',
            cancel_url: 'https://example.com/cancel',
            payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED',
            shipping_preference: 'NO_SHIPPING',
          },
        },
      },
    });
  });
});

describe('_paypal_prepare_payment_source_payload', () => {
  const base = {
    paymentMethodCode: 'paypal',
    reference: 'REF1',
    partnerName: 'John Doe',
    token: null,
    tokenize: false,
    operation: 'online_direct',
    invoiceAddressValues: { email_address: 'j@example.com', address: { country_code: 'US' } },
    hasShipping: true,
    baseUrl: 'https://example.com',
    accessToken: 'tok',
    threeDsPolicy: 'SCA_WHEN_REQUIRED' as const,
  };

  test('wallet payload configures the experience context and name', () => {
    const source = preparePaymentSourcePayload(base).paypal as Record<string, unknown>;
    expect(source.experience_context).toEqual({
      payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED',
      landing_page: 'LOGIN',
      shipping_preference: 'SET_PROVIDED_ADDRESS',
      user_action: 'PAY_NOW',
      return_url: 'https://example.com/payment/paypal/return?reference=REF1&access_token=tok',
      cancel_url: 'https://example.com/payment/paypal/cancel?reference=REF1&access_token=tok',
    });
    expect(source.name).toEqual({ given_name: 'John', surname: 'Doe' });
    expect(source.email_address).toBe('j@example.com');
    expect(source.address).toEqual({ country_code: 'US' });
    expect(source.vault_id).toBeUndefined();
  });

  test('a token is sent as vault_id; stored credentials only for offline payments', () => {
    const online = preparePaymentSourcePayload({
      ...base,
      token: { providerRef: 'V1' },
    }).paypal as Record<string, unknown>;
    expect(online.vault_id).toBe('V1');
    expect(online.stored_credential).toBeUndefined();
    const offline = preparePaymentSourcePayload({
      ...base,
      token: { providerRef: 'V1' },
      operation: 'offline',
    }).paypal as Record<string, unknown>;
    expect(offline.stored_credential).toEqual({
      payment_initiator: 'MERCHANT',
      usage: 'SUBSEQUENT',
    });
  });

  test('tokenization without a token asks to store the wallet on success', () => {
    const source = preparePaymentSourcePayload({ ...base, tokenize: true }).paypal as Record<
      string,
      unknown
    >;
    expect(source.attributes).toEqual({
      vault: {
        store_in_vault: 'ON_SUCCESS',
        usage_type: 'MERCHANT',
        customer_type: 'CONSUMER',
      },
    });
  });

  test('card without token sends name, billing address and 3DS method', () => {
    const card = preparePaymentSourcePayload({ ...base, paymentMethodCode: 'card' }).card as Record<
      string,
      unknown
    >;
    expect(card.name).toBe('John Doe');
    expect(card.billing_address).toEqual({ country_code: 'US' });
    expect(card.attributes).toEqual({ verification: { method: 'SCA_WHEN_REQUIRED' } });
    expect(card.stored_credential).toBeUndefined();
    expect(card.vault_id).toBeUndefined();
  });

  test('card with token is a stored-credential charge', () => {
    const card = preparePaymentSourcePayload({
      ...base,
      paymentMethodCode: 'card',
      token: { providerRef: 'V1' },
    }).card as Record<string, unknown>;
    expect(card.vault_id).toBe('V1');
    expect(card.stored_credential).toEqual({
      payment_initiator: 'MERCHANT',
      payment_type: 'UNSCHEDULED',
      usage: 'SUBSEQUENT',
    });
    expect(card.name).toBeUndefined();
    expect(card.attributes).toBeUndefined();
  });

  test('card tokenization stores the card and marks the first customer use', () => {
    const card = preparePaymentSourcePayload({
      ...base,
      paymentMethodCode: 'card',
      tokenize: true,
    }).card as Record<string, unknown>;
    expect(card.stored_credential).toEqual({
      payment_initiator: 'CUSTOMER',
      payment_type: 'ONE_TIME',
      usage: 'FIRST',
    });
    expect(card.attributes).toEqual({
      verification: { method: 'SCA_WHEN_REQUIRED' },
      vault: { store_in_vault: 'ON_SUCCESS' },
    });
  });
});

describe('_paypal_prepare_apm_order_payload', () => {
  test('locale falls back to the user language and country to the company', () => {
    const payload = prepareApmOrderPayload({
      paymentMethodCode: 'bancontact',
      reference: 'REF1',
      companyName: 'My Co',
      lineItemsPayload: { amount: { currency_code: 'EUR', value: '10.0' } },
      partnerCountryCode: null,
      companyCountryCode: 'BE',
      partnerName: 'John Doe',
      partnerEmail: 'j@example.com',
      partnerLang: 'fr_BE',
      userLang: 'en_US',
      baseUrl: 'https://example.com',
      accessToken: 'tok',
    });
    expect(payload.intent).toBe('CAPTURE');
    expect(payload.processing_instruction).toBe('ORDER_COMPLETE_ON_PAYMENT_APPROVAL');
    expect((payload.purchase_units as Record<string, unknown>[])[0]).toMatchObject({
      reference_id: 'REF1',
      custom_id: 'REF1',
      description: 'My Co: REF1',
      amount: { currency_code: 'EUR', value: '10.0' },
    });
    expect(payload.payment_source).toEqual({
      bancontact: { country_code: 'BE', name: 'John Doe', email: 'j@example.com' },
    });
    expect((payload.application_context as Record<string, unknown>).locale).toBe('fr-BE');
    expect((payload.application_context as Record<string, unknown>).return_url).toBe(
      'https://example.com/payment/paypal/return?reference=REF1&access_token=tok',
    );
  });
});

describe('return URLs and partner name', () => {
  test('both URLs carry the reference and access token', () => {
    expect(
      buildReturnUrls({ baseUrl: 'https://example.com', reference: 'SO/1', accessToken: 'a b' }),
    ).toEqual([
      'https://example.com/payment/paypal/return?reference=SO%2F1&access_token=a+b',
      'https://example.com/payment/paypal/cancel?reference=SO%2F1&access_token=a+b',
    ]);
  });

  test('first names keep all but the last word', () => {
    expect(splitPartnerName('John Doe')).toEqual(['John', 'Doe']);
    expect(splitPartnerName('Mary Jane Watson')).toEqual(['Mary Jane', 'Watson']);
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
    expect(splitPartnerName('  John   Doe ')).toEqual(['John', 'Doe']);
    expect(() => splitPartnerName('')).toThrow();
  });
});
