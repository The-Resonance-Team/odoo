import { describe, expect, test } from 'bun:test';

import {
  buildInvoiceRequestPayload,
  buildLegacyTokenChargePayload,
  buildTokenChargePayload,
  CURRENCY_DECIMALS,
  FPX_METHODS,
  getRoundedAmount,
  getReturnUrl,
  getSessionProviderReference,
  getSessionRenderingValues,
  getTokenChargeKind,
  hasTokenReference,
  floatRoundDown,
  urlEncode,
} from '../index';

// Ported expectations of odoo-old/addons/payment_xendit/tests/test_payment_transaction.py
// (payload tests) plus the const.py maps they rely on.

const REDIRECT_URL = 'https://shop.example.com/payment/xendit/return';
const UUID = '12345678-1234-5678-1234-567812345678';

describe('amount rounding', () => {
  // test_rounded_amount_idr
  test('rounds IDR down to the nearest unit', () => {
    expect(
      getRoundedAmount({ amount: 1000.5, currencyName: 'IDR', currencyDecimalPlaces: 2 }),
    ).toBe(1000);
  });

  test('uses the addon currency table before the currency digits', () => {
    expect(CURRENCY_DECIMALS.USD).toBe(0);
    expect(getRoundedAmount({ amount: 10.99, currencyName: 'USD', currencyDecimalPlaces: 2 })).toBe(
      10,
    );
    expect(getRoundedAmount({ amount: 10.99, currencyName: 'XYZ', currencyDecimalPlaces: 2 })).toBe(
      10.99,
    );
  });

  test('rounds towards zero', () => {
    expect(floatRoundDown(1000.5, 0)).toBe(1000);
    expect(floatRoundDown(-1000.5, 0)).toBe(-1000);
    expect(floatRoundDown(2.675, 2)).toBe(2.67);
    expect(floatRoundDown(0, 2)).toBe(0);
  });

  test('rejects an invalid precision like Odoo', () => {
    expect(() => floatRoundDown(1, -1)).toThrow();
    expect(() => floatRoundDown(1, 1.5)).toThrow();
  });
});

describe('session request payload', () => {
  const baseInput = {
    reference: 'tx1',
    amount: 11100,
    currencyName: 'IDR',
    currencyDecimalPlaces: 2,
    operation: 'online',
    partnerName: 'John Doe',
    partnerId: 7,
    partnerEmail: 'john.doe@example.com',
    partnerPhone: '+32 12 34 56 78',
    paymentMethodCode: 'card',
    companyCountryCode: 'ID',
    redirectUrl: REDIRECT_URL,
    accessToken: 'token123',
    uuid: UUID,
  };

  // test_no_item_missing_from_session_request_payload
  test('has every expected item', () => {
    expect(buildInvoiceRequestPayload(baseInput)).toEqual({
      reference_id: 'tx1',
      session_type: 'PAY',
      mode: 'PAYMENT_LINK',
      amount: 11100,
      description: 'tx1',
      customer: {
        reference_id: 'customer712345678',
        type: 'INDIVIDUAL',
        individual_detail: { given_names: 'John', surname: 'Doe' },
        email: 'john.doe@example.com',
        mobile_number: '+3212345678',
      },
      success_return_url: `${REDIRECT_URL}?tx_ref=tx1&access_token=token123&success=true`,
      cancel_return_url: REDIRECT_URL,
      allowed_payment_channels: ['CARDS'],
      currency: 'IDR',
      country: 'ID',
    });
  });

  // test_card_session_payload_with_tokenization
  test('adds tokenization settings for card payments that save details', () => {
    const payload = buildInvoiceRequestPayload({ ...baseInput, tokenize: true });
    expect(payload.session_type).toBe('PAY');
    expect(payload.allow_save_payment_method).toBe('FORCED');
    expect(payload.channel_properties).toEqual({
      cards: { card_on_file_type: 'CUSTOMER_UNSCHEDULED' },
    });
    expect(payload.allowed_payment_channels).toEqual(['CARDS']);
  });

  // test_card_session_payload_without_tokenization
  test('has no tokenization settings without tokenize', () => {
    const payload = buildInvoiceRequestPayload(baseInput);
    expect('allow_save_payment_method' in payload).toBe(false);
    expect('channel_properties' in payload).toBe(false);
  });

  // test_validation_session_payload_is_save
  test('builds a SAVE session with zero amount for validation', () => {
    const payload = buildInvoiceRequestPayload({
      ...baseInput,
      operation: 'validation',
      tokenize: true,
    });
    expect(payload.session_type).toBe('SAVE');
    expect(payload.amount).toBe(0);
  });

  test('lists every FPX bank for fpx payments', () => {
    const payload = buildInvoiceRequestPayload({ ...baseInput, paymentMethodCode: 'fpx' });
    expect(payload.allowed_payment_channels).toEqual([...FPX_METHODS]);
  });

  test('falls back to Customer for an empty given name', () => {
    const payload = buildInvoiceRequestPayload({ ...baseInput, partnerName: '!!!' });
    expect(payload.customer.individual_detail).toEqual({ given_names: 'Customer' });
  });

  test('keeps a single-word name as given name without surname', () => {
    const payload = buildInvoiceRequestPayload({ ...baseInput, partnerName: 'Doe' });
    expect(payload.customer.individual_detail).toEqual({ given_names: 'Doe' });
  });

  test('omits the country without a company country', () => {
    const payload = buildInvoiceRequestPayload({ ...baseInput, companyCountryCode: null });
    expect('country' in payload).toBe(false);
  });
});

describe('session rendering values', () => {
  // test_no_item_missing_from_rendering_values and
  // test_rendering_values_save_session_id_as_provider_reference
  test('returns the payment link and the session reference', () => {
    const session = {
      payment_session_id: 'ps-64a8f9c614802d6c402cd82d',
      payment_link_url: 'https://xen.to/kGxPCi60',
    };
    expect(getSessionRenderingValues(session)).toEqual({
      apiUrl: 'https://xen.to/kGxPCi60',
      httpMethod: 'get',
    });
    expect(getSessionProviderReference(session)).toBe('ps-64a8f9c614802d6c402cd82d');
    expect(getSessionProviderReference({ id: 'ps-1' })).toBe('ps-1');
    expect(getSessionProviderReference(null)).toBeNull();
  });
});

describe('token charge payloads', () => {
  const baseInput = {
    reference: 'tx1',
    tokenRef: 'pt-token123',
    paymentMethodCode: 'card',
    currencyName: 'IDR',
    currencyDecimalPlaces: 2,
    amount: 1000.5,
    companyCountryCode: 'ID',
    operation: 'online',
    returnUrl: REDIRECT_URL,
  };

  // test_no_item_missing_from_token_charge_payload
  test('has every expected item', () => {
    expect(buildTokenChargePayload(baseInput)).toEqual({
      reference_id: 'tx1',
      type: 'PAY',
      country: 'ID',
      currency: 'IDR',
      request_amount: 1000,
      capture_method: 'AUTOMATIC',
      payment_token_id: 'pt-token123',
      channel_properties: {
        card_on_file_type: 'CUSTOMER_UNSCHEDULED',
        success_return_url: REDIRECT_URL,
        failure_return_url: REDIRECT_URL,
      },
    });
  });

  // test_token_charge_return_url_carries_return_params_in_request_context
  test('carries the return params on success in a request context', () => {
    const payload = buildTokenChargePayload({
      ...baseInput,
      inRequestContext: true,
      accessToken: 'token123',
    });
    expect(payload.channel_properties?.failure_return_url).toBe(REDIRECT_URL);
    expect(payload.channel_properties?.success_return_url).toBe(
      `${REDIRECT_URL}?tx_ref=tx1&access_token=token123&success=true`,
    );
  });

  // test_token_charge_card_on_file_type_for_offline_operation
  test('flags offline charges as merchant initiated', () => {
    const payload = buildTokenChargePayload({ ...baseInput, operation: 'offline' });
    expect(payload.channel_properties?.card_on_file_type).toBe('MERCHANT_UNSCHEDULED');
  });

  test('has no card properties for non-card methods', () => {
    const payload = buildTokenChargePayload({ ...baseInput, paymentMethodCode: 'ovo' });
    expect('channel_properties' in payload).toBe(false);
  });

  // test_no_item_missing_from_legacy_token_charge_payload
  test('builds the legacy credit card charge payload', () => {
    expect(
      buildLegacyTokenChargePayload({
        tokenRef: 'legacy-token-123',
        reference: 'tx1',
        amount: 1000.5,
        currencyName: 'IDR',
        currencyDecimalPlaces: 2,
      }),
    ).toEqual({
      token_id: 'legacy-token-123',
      external_id: 'tx1',
      amount: 1000,
      currency: 'IDR',
      is_recurring: true,
    });
  });

  // test_send_payment_request_dispatches_*_token
  test('dispatches by token prefix', () => {
    expect(getTokenChargeKind('pt-abc123')).toBe('v3');
    expect(getTokenChargeKind('legacy-token-123')).toBe('legacy');
  });

  test('requires a token reference to charge', () => {
    expect(hasTokenReference('pt-abc123')).toBe(true);
    expect(hasTokenReference('')).toBe(false);
    expect(hasTokenReference(null)).toBe(false);
  });

  test('builds the return URL from the provider base URL', () => {
    expect(getReturnUrl('https://shop.example.com')).toBe(
      'https://shop.example.com/payment/xendit/return',
    );
  });
});

describe('urlEncode', () => {
  test('matches Python urlencode escaping', () => {
    expect(urlEncode({ tx_ref: 'INV/1', access_token: 'a b+c', success: 'true' })).toBe(
      'tx_ref=INV%2F1&access_token=a+b%2Bc&success=true',
    );
    expect(urlEncode({ star: '*', tilde: '~' })).toBe('star=%2A&tilde=~');
  });
});
