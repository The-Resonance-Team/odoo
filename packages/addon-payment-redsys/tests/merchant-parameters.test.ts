import { describe, expect, test } from 'bun:test';

import {
  RETURN_URL,
  WEBHOOK_URL,
  calculateSignature,
  decodeMerchantParameters,
  prepareMerchantParameters,
  prepareRenderingValues,
  prepareRequestPayload,
  type MerchantParametersInput,
} from '@odoo/addon-payment-redsys';

import { EUR, SECRET_KEY } from './fixtures';

// Source: addons/payment_redsys/models/payment_transaction.py:56-150.
const partner = {
  city: 'Madrid',
  address: 'Calle Mayor 1',
  zip: '28013',
  name: 'Company 1',
  email: 'buyer@example.com',
  countryNumericCode: '724',
  stateCode: 'MD',
} as const;

function input(overrides: Partial<MerchantParametersInput> = {}): MerchantParametersInput {
  return {
    amount: 1111.11,
    currency: EUR,
    merchantCode: '99999999',
    merchantTerminal: '777',
    reference: '1700000000',
    baseUrl: 'http://localhost:8069',
    paymentMethodCode: 'card',
    partner,
    ...overrides,
  };
}

describe('prepareMerchantParameters', () => {
  test('no important item is missing (Odoo test_payment_transaction.py:21-30)', () => {
    const parameters = prepareMerchantParameters(input());
    expect(parameters.DS_MERCHANT_AMOUNT).toBe('111111');
    expect(parameters.DS_MERCHANT_CURRENCY).toBe(978);
    expect(parameters.DS_MERCHANT_ORDER).toBe('1700000000');
    expect(parameters.DS_MERCHANT_PAYMETHODS).toBe('C');
    expect(parameters.DS_MERCHANT_TRANSACTIONTYPE).toBe('0');
    expect(parameters.DS_MERCHANT_URLOK).toBe(`http://localhost:8069${RETURN_URL}`);
    expect(parameters.DS_MERCHANT_URLKO).toBe(`http://localhost:8069${RETURN_URL}`);
    expect(parameters.DS_MERCHANT_MERCHANTURL).toBe(`http://localhost:8069${WEBHOOK_URL}`);
    expect(parameters.DS_MERCHANT_EMV3DS).toEqual({
      billAddrCity: 'Madrid',
      billAddrCountry: '724',
      billAddrLine1: 'Calle Mayor 1',
      billAddrPostCode: '28013',
      cardholderName: 'Company 1',
      email: 'buyer@example.com',
      billAddrState: 'MD',
    });
  });

  test('the state code is omitted when empty (payment_transaction.py:120-121)', () => {
    const parameters = prepareMerchantParameters(input({ partner: { ...partner, stateCode: '' } }));
    expect(parameters.DS_MERCHANT_EMV3DS).not.toHaveProperty('billAddrState');
  });

  test('tokenization sets the COF fields (Odoo test:32-39)', () => {
    const parameters = prepareMerchantParameters(input({ tokenize: true }));
    expect(parameters.DS_MERCHANT_COF_INI).toBe('S');
    expect(parameters.DS_MERCHANT_COF_TYPE).toBe('R');
    expect(parameters.DS_MERCHANT_IDENTIFIER).toBe('REQUIRED');
  });

  test('a token payment sets direct payment fields (Odoo test:41-50)', () => {
    const parameters = prepareMerchantParameters(
      input({ token: { providerRef: 'test_identifier_123' } }),
    );
    expect(parameters.DS_MERCHANT_COF_TYPE).toBe('R');
    expect(parameters.DS_MERCHANT_DIRECTPAYMENT).toBe('true');
    expect(parameters.DS_MERCHANT_EXCEP_SCA).toBe('MIT');
    expect(parameters.DS_MERCHANT_IDENTIFIER).toBe('test_identifier_123');
  });

  test('tokenization wins over an existing token (payment_transaction.py:137-149)', () => {
    const parameters = prepareMerchantParameters(
      input({ tokenize: true, token: { providerRef: 'test_identifier_123' } }),
    );
    expect(parameters.DS_MERCHANT_IDENTIFIER).toBe('REQUIRED');
    expect(parameters.DS_MERCHANT_DIRECTPAYMENT).toBeUndefined();
  });

  test('the paymethods code follows the method mapping', () => {
    expect(
      prepareMerchantParameters(input({ paymentMethodCode: 'bizum' })).DS_MERCHANT_PAYMETHODS,
    ).toBe('z');
    expect(
      prepareMerchantParameters(input({ paymentMethodCode: null })).DS_MERCHANT_PAYMETHODS,
    ).toBe('C');
  });
});

describe('prepareRequestPayload', () => {
  test('encodes the parameters and signs them (payment_transaction.py:83-100)', () => {
    const payload = prepareRequestPayload({
      merchantParameters: { DS_MERCHANT_ORDER: '1700000000' },
      reference: '1700000000',
      secretKey: SECRET_KEY,
    });
    expect(payload.Ds_SignatureVersion).toBe('HMAC_SHA256_V1');
    expect(decodeMerchantParameters(payload.Ds_MerchantParameters)).toEqual({
      DS_MERCHANT_ORDER: '1700000000',
    });
    expect(payload.Ds_Signature).toBe(
      calculateSignature(payload.Ds_MerchantParameters, '1700000000', SECRET_KEY),
    );
  });

  test('rendering values pair the API URL with the payload (payment_transaction.py:56-71)', () => {
    const payload = prepareRequestPayload({
      merchantParameters: { a: 1 },
      reference: '1700000000',
      secretKey: SECRET_KEY,
    });
    const values = prepareRenderingValues(payload, false);
    expect(values.api_url).toBe('https://sis-t.redsys.es:25443/sis/realizarPago');
    expect(values.url_params).toBe(payload);
  });
});
