import { describe, expect, test } from 'bun:test';

import {
  applyUpdatesDecision,
  decodeMerchantParameters,
  extractAmountData,
  extractReference,
  extractTokenValues,
} from '@odoo/addon-payment-redsys';

import { ENCODED_MERCHANT_PARAMETERS, EUR, JPY, MERCHANT_PARAMETERS, USD } from './fixtures';

// Source: addons/payment_redsys/models/payment_transaction.py:152-207.
describe('response handling', () => {
  test('decodeMerchantParameters parses the Base64 JSON', () => {
    expect(decodeMerchantParameters(ENCODED_MERCHANT_PARAMETERS)).toEqual(MERCHANT_PARAMETERS);
  });

  test('_extract_reference returns Ds_Order for Redsys (payment_transaction.py:152-157)', () => {
    expect(extractReference('redsys', MERCHANT_PARAMETERS)).toBe('Test Transaction');
    expect(extractReference('redsys', {})).toBeNull();
    expect(extractReference('stripe', MERCHANT_PARAMETERS)).toBeNull();
  });

  test('_extract_amount_data returns amount and currency (Odoo test:62-68)', () => {
    expect(extractAmountData(MERCHANT_PARAMETERS, EUR, [EUR, USD])).toEqual({
      amount: 1111.11,
      currencyCode: 'EUR',
    });
  });

  test('Ds_Amount and Ds_Currency may be strings', () => {
    expect(extractAmountData({ Ds_Amount: '111111', Ds_Currency: '978' }, EUR, [EUR])).toEqual({
      amount: 1111.11,
      currencyCode: 'EUR',
    });
  });

  test('a missing amount is zero and an unknown currency has no code', () => {
    expect(extractAmountData({}, EUR, [EUR])).toEqual({
      amount: 0,
      currencyCode: undefined,
    });
    expect(
      extractAmountData({ Ds_Amount: 5, Ds_Currency: 999 }, EUR, [EUR]).currencyCode,
    ).toBeUndefined();
  });

  test('the transaction currency supplies the decimals', () => {
    expect(extractAmountData({ Ds_Amount: 500, Ds_Currency: 392 }, JPY, [JPY])).toEqual({
      amount: 500,
      currencyCode: 'JPY',
    });
    expect(extractAmountData({ Ds_Amount: 500, Ds_Currency: 392 }, EUR, [JPY])).toEqual({
      amount: 5,
      currencyCode: 'JPY',
    });
  });

  test('_extract_token_values maps the fields (Odoo test:83-88)', () => {
    expect(
      extractTokenValues({
        Ds_Merchant_Identifier: 'test_identifier_123',
        Ds_Card_Number: '454881******0003',
      }),
    ).toEqual({ providerRef: 'test_identifier_123', paymentDetails: '0003' });
    expect(extractTokenValues({})).toEqual({ providerRef: null, paymentDetails: '' });
  });
});

describe('applyUpdatesDecision', () => {
  test('a successful response is done and the brand selects the method (Odoo tests:70-81)', () => {
    expect(applyUpdatesDecision(MERCHANT_PARAMETERS)).toEqual({
      paymentMethodCode: 'visa',
      state: 'done',
      errorMessage: undefined,
      unknownStatus: false,
    });
  });

  test('0400 and 0900 are done, 9915 cancels', () => {
    expect(applyUpdatesDecision({ Ds_Response: '0400' }).state).toBe('done');
    expect(applyUpdatesDecision({ Ds_Response: '0900' }).state).toBe('done');
    expect(applyUpdatesDecision({ Ds_Response: '9915' })).toMatchObject({ state: 'cancel' });
  });

  test('a known error code carries its group message', () => {
    expect(applyUpdatesDecision({ Ds_Response: '0102' })).toMatchObject({
      state: 'error',
      errorMessage: 'Invalid card details.',
      unknownStatus: false,
    });
  });

  test('an unknown status is an error with the Odoo message (payment_transaction.py:179-181)', () => {
    expect(applyUpdatesDecision({ Ds_Response: '1234' })).toMatchObject({
      state: 'error',
      errorMessage: 'Unknown status code: 1234',
      unknownStatus: true,
    });
    expect(applyUpdatesDecision({ Ds_Response: '0100' }).unknownStatus).toBe(true);
  });

  test('the payment method falls back to the brand code, or stays unset', () => {
    expect(
      applyUpdatesDecision({ Ds_Response: '0000', Ds_Card_Brand: 'X' }).paymentMethodCode,
    ).toBe('X');
    expect(applyUpdatesDecision({ Ds_Response: '0000' }).paymentMethodCode).toBeUndefined();
  });

  test('Ds_Response is required', () => {
    expect(() => applyUpdatesDecision({})).toThrow(TypeError);
  });
});
