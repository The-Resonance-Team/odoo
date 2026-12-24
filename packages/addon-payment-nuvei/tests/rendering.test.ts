import { describe, expect, test } from 'bun:test';

import {
  FullNameRequiredError,
  LIVE_API_URL,
  TEST_API_URL,
  buildRenderingValues,
  calculateSignature,
  roundAmount,
  splitPartnerName,
} from '@odoo/addon-payment-nuvei';

import type { RenderingValuesInput } from '@odoo/addon-payment-nuvei';

// The Odoo test fixtures: the default partner of addons/payment/tests/common.py
// and the dummy provider of payment_nuvei/tests/common.py (Odoo 20 @ 67611077d3ee).
function renderingInput(overrides: Partial<RenderingValuesInput> = {}): RenderingValuesInput {
  return {
    providerCode: 'nuvei',
    partnerName: 'Norbert Buyer',
    partner: {
      address: 'Huge Street 2/543',
      city: 'Sin City',
      countryCode: 'BE',
      email: 'norbert.buyer@example.com',
      lang: 'en_US',
      stateCode: null,
      zip: '1000',
    },
    paymentMethodCode: 'dummy',
    paymentMethodName: 'Dummy Payment Method',
    amount: 1111.11,
    currencyName: 'EUR',
    currencyDecimalPlaces: 2,
    phone: '+3212345678',
    baseUrl: 'https://example.test',
    reference: 'Test Transaction',
    accessToken: 'access-token',
    userTokenId: '0000-0000-0000-0000',
    timestamp: '2024-09-06.22:27:37',
    merchantIdentifier: '123456abc',
    siteIdentifier: '1234',
    secretKey: 'dummy',
    isLive: false,
    ...overrides,
  };
}

const RETURN_URL = 'https://example.test/payment/nuvei/return';
const CANCEL_URL = `${RETURN_URL}?tx_ref=Test+Transaction&error_access_token=access-token`;

describe('_get_specific_rendering_values (payment_transaction.py:21-100)', () => {
  test('no item is missing, ported from test_no_item_missing_from_rendering_values', () => {
    const expectedParams: Record<string, string> = {
      address1: 'Huge Street 2/543',
      city: 'Sin City',
      country: 'BE',
      currency: 'EUR',
      email: 'norbert.buyer@example.com',
      encoding: 'UTF-8',
      first_name: 'Norbert',
      item_amount_1: '1111.11',
      item_name_1: 'Test Transaction',
      item_quantity_1: '1',
      productId: 'Test Transaction',
      last_name: 'Buyer',
      merchantLocale: 'en_US',
      merchant_id: '123456abc',
      merchant_site_id: '1234',
      payment_method_mode: 'filter',
      payment_method: 'dummy',
      phone1: '+3212345678',
      state: '',
      user_token_id: '0000-0000-0000-0000',
      time_stamp: '2024-09-06.22:27:37',
      total_amount: '1111.11',
      version: '4.0.0',
      zip: '1000',
      back_url: CANCEL_URL,
      error_url: CANCEL_URL,
      notify_url: 'https://example.test/payment/nuvei/webhook',
      pending_url: RETURN_URL,
      success_url: RETURN_URL,
    };
    expectedParams.checksum = calculateSignature(expectedParams, 'dummy', false);

    expect(buildRenderingValues(renderingInput())).toEqual({
      apiUrl: TEST_API_URL,
      urlParams: expectedParams,
    });
  });

  test('the live provider uses the live endpoint', () => {
    expect(buildRenderingValues(renderingInput({ isLive: true }))?.apiUrl).toBe(LIVE_API_URL);
  });

  test('the payment method is mapped to its Nuvei code', () => {
    const values = buildRenderingValues(renderingInput({ paymentMethodCode: 'card' }));
    expect(values?.urlParams.payment_method).toBe('cc_card');
  });

  test('the cancel URL uses Python quote_plus escaping', () => {
    const values = buildRenderingValues(renderingInput({ accessToken: "ab+cd/ef==~*!'()" }));
    expect(values?.urlParams.back_url).toBe(
      `${RETURN_URL}?tx_ref=Test+Transaction&error_access_token=ab%2Bcd%2Fef%3D%3D~%2A%21%27%28%29`,
    );
    expect(values?.urlParams.error_url).toBe(values?.urlParams.back_url);
  });

  test('another provider delegates to super', () => {
    expect(buildRenderingValues(renderingInput({ providerCode: 'other' }))).toBeNull();
  });

  test('boleto requires both names, ported from the UserError branch', () => {
    expect(() =>
      buildRenderingValues(
        renderingInput({
          paymentMethodCode: 'boleto',
          paymentMethodName: 'Boleto',
          partnerName: 'Cher',
        }),
      ),
    ).toThrow(FullNameRequiredError);
    try {
      buildRenderingValues(
        renderingInput({
          paymentMethodCode: 'boleto',
          paymentMethodName: 'Boleto',
          partnerName: 'Cher',
        }),
      );
    } catch (error) {
      expect((error as FullNameRequiredError).message).toBe(
        'Boleto requires both a first and last name.',
      );
      expect((error as FullNameRequiredError).paymentMethodName).toBe('Boleto');
    }
  });

  test('boleto accepts a first and last name', () => {
    const values = buildRenderingValues(
      renderingInput({ paymentMethodCode: 'boleto', paymentMethodName: 'Boleto' }),
    );
    expect(values?.urlParams.first_name).toBe('Norbert');
    expect(values?.urlParams.last_name).toBe('Buyer');
  });

  test('webpay rounds USD to an integer, ported from test_processing_values_contain_rounded_amount_usd_webpay', () => {
    const values = buildRenderingValues(
      renderingInput({
        paymentMethodCode: 'webpay',
        amount: 1000.5,
        currencyName: 'USD',
        currencyDecimalPlaces: 2,
      }),
    );
    // Odoo asserts 1000 against the float 1000.0; the wire value is "1000.0".
    expect(values?.urlParams.total_amount).toBe('1000.0');
    expect(values?.urlParams.item_amount_1).toBe('1000.0');
  });

  test('card rounds DOWN to the currency precision', () => {
    const values = buildRenderingValues(
      renderingInput({ paymentMethodCode: 'card', amount: 1000.567 }),
    );
    expect(values?.urlParams.total_amount).toBe('1000.56');
  });

  test('names are truncated to 30 and 40 code points', () => {
    const firstName = 'é'.repeat(35);
    const lastName = 'ü'.repeat(45);
    const values = buildRenderingValues(
      renderingInput({ partnerName: `${firstName} ${lastName}` }),
    );
    expect(values?.urlParams.first_name).toBe('é'.repeat(30));
    expect(values?.urlParams.last_name).toBe('ü'.repeat(40));
  });

  test('a missing phone and empty partner fields become empty strings', () => {
    const values = buildRenderingValues(
      renderingInput({
        phone: null,
        partner: {
          countryCode: 'US',
          lang: 'en_US',
        },
      }),
    );
    expect(values?.urlParams.phone1).toBe('');
    expect(values?.urlParams.address1).toBe('');
    expect(values?.urlParams.city).toBe('');
    expect(values?.urlParams.state).toBe('');
    expect(values?.urlParams.zip).toBe('');
  });
});

describe('float_round for the Nuvei amount (payment_transaction.py:45-49)', () => {
  test('integer methods drop every decimal', () => {
    expect(roundAmount(1000.5, 'webpay', 2)).toBe(1000);
  });

  test('other methods keep the currency precision, rounding DOWN', () => {
    expect(roundAmount(1000.567, 'card', 2)).toBe(1000.56);
    expect(roundAmount(1000.9, 'card', 0)).toBe(1000);
    expect(roundAmount(1000.999, 'card', 2)).toBe(1000.99);
  });
});

describe('payment.utils.split_partner_name (payment/utils.py:231-242)', () => {
  test('two or more words split before the last one', () => {
    expect(splitPartnerName('Norbert Buyer')).toEqual(['Norbert', 'Buyer']);
    expect(splitPartnerName('Mary Jane Watson')).toEqual(['Mary Jane', 'Watson']);
  });

  test('whitespace runs collapse like Python str.split()', () => {
    expect(splitPartnerName('  Norbert   Buyer ')).toEqual(['Norbert', 'Buyer']);
  });

  test('a single word is a first name with no last name', () => {
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
  });

  test('an empty name returns empties instead of IndexError (intentional difference)', () => {
    expect(splitPartnerName('')).toEqual(['', '']);
  });
});
