import { describe, expect, test } from 'bun:test';

import {
  buildCaptureRequestData,
  buildRefundRequestData,
  buildTokenPaymentRequestData,
  buildVoidRequestData,
  getApplicationInfo,
  getCaptureDelayHours,
  getLineItems,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/models/payment_transaction.py:44-200.

const EUR = { name: 'EUR', decimalPlaces: 2 };
const CLP = { name: 'CLP', decimalPlaces: 0 };
const billingAddress = {
  city: 'Sin City',
  country: 'BE',
  stateOrProvince: 'Unknown',
  postalCode: '1000',
  street: 'Huge Street',
  houseNumberOrName: '42',
};
const deliveryAddress = { ...billingAddress, city: 'Delivery City' };

describe('shared payload values', () => {
  test('application info names Odoo and the caller-supplied version', () => {
    expect(getApplicationInfo('20.0+e')).toEqual({
      externalPlatform: { name: 'Odoo', version: '20.0+e', integrator: 'Odoo SA' },
    });
  });

  test('line items carry the converted amount', () => {
    expect(getLineItems(111111, 'Test Transaction')).toEqual([
      { amountIncludingTax: 111111, quantity: '1', description: 'Test Transaction' },
    ]);
  });

  test('capture delay is forced to zero unless capture is manual', () => {
    expect(getCaptureDelayHours(false)).toEqual({ captureDelayHours: 0 });
    expect(getCaptureDelayHours(true)).toEqual({});
  });
});

describe('token payment request', () => {
  const input = {
    merchantAccount: 'MerchantAccount',
    amount: 1111.11,
    currency: EUR,
    countryCode: 'BE',
    reference: 'Test Transaction',
    tokenProviderReference: 'token-ref',
    shopperReference: 'ODOO_PARTNER_7',
    shopperIp: '127.0.0.1',
    partnerEmail: 'norbert.buyer@example.com',
    partnerName: 'Norbert Buyer',
    partnerPhone: '0032 12 34 56 78',
    addresses: { billingAddress, deliveryAddress },
    captureManually: false,
    odooVersion: '20.0',
  };

  test('builds the full token payload', () => {
    expect(buildTokenPaymentRequestData(input)).toEqual({
      merchantAccount: 'MerchantAccount',
      amount: { value: 111111, currency: 'EUR' },
      applicationInfo: {
        externalPlatform: { name: 'Odoo', version: '20.0', integrator: 'Odoo SA' },
      },
      countryCode: 'BE',
      reference: 'Test Transaction',
      paymentMethod: { storedPaymentMethodId: 'token-ref' },
      shopperReference: 'ODOO_PARTNER_7',
      recurringProcessingModel: 'Subscription',
      shopperIP: '127.0.0.1',
      shopperInteraction: 'ContAuth',
      shopperEmail: 'norbert.buyer@example.com',
      shopperName: { firstName: 'Norbert', lastName: 'Buyer' },
      telephoneNumber: '0032 12 34 56 78',
      billingAddress,
      deliveryAddress,
      lineItems: [{ amountIncludingTax: 111111, quantity: '1', description: 'Test Transaction' }],
      captureDelayHours: 0,
    });
  });

  test('manual capture drops captureDelayHours', () => {
    const data = buildTokenPaymentRequestData({ ...input, captureManually: true });
    expect('captureDelayHours' in data).toBe(false);
  });
});

describe('capture, void and refund requests', () => {
  test('capture converts the amount', () => {
    expect(
      buildCaptureRequestData({
        merchantAccount: 'MerchantAccount',
        amount: 9.99,
        currency: EUR,
        reference: 'Test Transaction',
      }),
    ).toEqual({
      merchantAccount: 'MerchantAccount',
      amount: { value: 999, currency: 'EUR' },
      reference: 'Test Transaction',
    });
  });

  test('capture honors the Adyen currency override', () => {
    expect(
      buildCaptureRequestData({
        merchantAccount: 'MA',
        amount: 1111.11,
        currency: CLP,
        reference: 'R',
      }).amount.value,
    ).toBe(111111);
  });

  test('void sends only the merchant account and reference', () => {
    expect(buildVoidRequestData({ merchantAccount: 'MA', reference: 'R' })).toEqual({
      merchantAccount: 'MA',
      reference: 'R',
    });
  });

  test('refund negates the stored negative amount', () => {
    expect(
      buildRefundRequestData({
        merchantAccount: 'MA',
        amount: -9.99,
        currency: EUR,
        reference: 'R',
      }).amount.value,
    ).toBe(999);
  });
});
