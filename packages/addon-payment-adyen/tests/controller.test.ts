import { describe, expect, test } from 'bun:test';

import {
  buildDirectPaymentRequestData,
  buildPaymentMethodsRequestData,
  getRedirectDetails,
  getReturnUrl,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/controllers/main.py:27-240.

const EUR = { name: 'EUR', decimalPlaces: 2 };
const billingAddress = {
  city: 'Sin City',
  country: 'BE',
  stateOrProvince: 'Unknown',
  postalCode: '1000',
  street: 'Huge Street',
  houseNumberOrName: '42',
};

describe('payment methods request', () => {
  test('builds the Adyen payment methods payload', () => {
    expect(
      buildPaymentMethodsRequestData({
        merchantAccount: 'MerchantAccount',
        formattedAmount: { value: 111111, currency: 'EUR' },
        countryCode: 'BE',
        shopperLocale: 'en-US',
        shopperReference: 'ODOO_PARTNER_7',
      }),
    ).toEqual({
      merchantAccount: 'MerchantAccount',
      amount: { value: 111111, currency: 'EUR' },
      countryCode: 'BE',
      shopperLocale: 'en-US',
      shopperReference: 'ODOO_PARTNER_7',
      channel: 'Web',
    });
  });

  test('no partner sends a null shopper reference', () => {
    expect(
      buildPaymentMethodsRequestData({
        merchantAccount: 'MA',
        formattedAmount: { value: null, currency: null },
        countryCode: 'NL',
        shopperLocale: 'en-US',
        shopperReference: null,
      }).shopperReference,
    ).toBeNull();
  });
});

describe('direct payment request', () => {
  const input = {
    merchantAccount: 'MerchantAccount',
    convertedAmount: 111111,
    currency: EUR,
    odooVersion: '20.0',
    countryCode: 'BE',
    reference: 'Test Transaction',
    paymentMethod: { type: 'scheme' },
    shopperReference: 'ODOO_PARTNER_7',
    shopperIp: '127.0.0.1',
    partnerEmail: 'norbert.buyer@example.com',
    partnerName: 'Norbert Buyer',
    partnerPhone: '0032 12 34 56 78',
    tokenize: true,
    browserInfo: { acceptHeader: '*/*' },
    baseUrl: 'https://example.com',
    addresses: { billingAddress },
    captureManually: false,
  };

  test('builds the full direct payment payload', () => {
    expect(buildDirectPaymentRequestData(input)).toEqual({
      merchantAccount: 'MerchantAccount',
      amount: { value: 111111, currency: 'EUR' },
      applicationInfo: {
        externalPlatform: { name: 'Odoo', version: '20.0', integrator: 'Odoo SA' },
      },
      countryCode: 'BE',
      reference: 'Test Transaction',
      paymentMethod: { type: 'scheme' },
      shopperReference: 'ODOO_PARTNER_7',
      recurringProcessingModel: 'CardOnFile',
      shopperIP: '127.0.0.1',
      shopperInteraction: 'Ecommerce',
      shopperEmail: 'norbert.buyer@example.com',
      shopperName: { firstName: 'Norbert', lastName: 'Buyer' },
      telephoneNumber: '0032 12 34 56 78',
      storePaymentMethod: true,
      authenticationData: { threeDSRequestData: { nativeThreeDS: 'preferred' } },
      channel: 'web',
      origin: 'https://example.com',
      browserInfo: { acceptHeader: '*/*' },
      returnUrl: 'https://example.com/payment/adyen/return?merchantReference=Test Transaction',
      billingAddress,
      lineItems: [{ amountIncludingTax: 111111, quantity: '1', description: 'Test Transaction' }],
      captureDelayHours: 0,
    });
  });

  test('manual capture drops captureDelayHours', () => {
    const data = buildDirectPaymentRequestData({ ...input, captureManually: true });
    expect('captureDelayHours' in data).toBe(false);
  });

  test('missing email and phone become empty strings', () => {
    const data = buildDirectPaymentRequestData({
      ...input,
      partnerEmail: '',
      partnerPhone: '',
    });
    expect(data.shopperEmail).toBe('');
    expect(data.telephoneNumber).toBe('');
  });
});

describe('return URL', () => {
  test('keeps the base path and embeds the reference', () => {
    expect(getReturnUrl('https://example.com/odoo', 'R 1')).toBe(
      'https://example.com/odoo/payment/adyen/return?merchantReference=R 1',
    );
  });
});

describe('redirect details', () => {
  test('wraps the redirect result like the controller', () => {
    expect(getRedirectDetails('redirect-result')).toEqual({
      details: { redirectResult: 'redirect-result' },
    });
  });
});
