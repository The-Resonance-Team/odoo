import { describe, expect, test } from 'bun:test';

import {
  extractAmountData,
  extractTokenValues,
  getSpecificProcessingValues,
  mapPaymentMethodCode,
  planUpdates,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/models/payment_transaction.py:19-455.

const EUR = { name: 'EUR', decimalPlaces: 2 };
const CLP = { name: 'CLP', decimalPlaces: 0 };

describe('specific processing values', () => {
  test('the Odoo processing case converts 1111.11 EUR to 111111', () => {
    // test_adyen.py test_processing_values.
    expect(getSpecificProcessingValues(1111.11, EUR)).toEqual({ converted_amount: 111111 });
  });
});

describe('extractAmountData', () => {
  test('reads the amount and currency from the notification', () => {
    expect(extractAmountData({ value: 111111, currency: 'EUR' }, EUR)).toEqual({
      amount: 1111.11,
      currencyCode: 'EUR',
      precisionDigits: undefined,
    });
  });

  test('exposes the Adyen precision override', () => {
    expect(extractAmountData({ value: 111111, currency: 'CLP' }, CLP)).toEqual({
      amount: 1111.11,
      currencyCode: 'CLP',
      precisionDigits: 2,
    });
  });

  test('missing data becomes zero or null', () => {
    expect(extractAmountData(null, EUR)).toEqual({
      amount: 0,
      currencyCode: null,
      precisionDigits: undefined,
    });
  });
});

describe('extractTokenValues', () => {
  test('maps the recurring token fields', () => {
    // test_adyen.py test_extract_token_values_maps_fields_correctly.
    expect(
      extractTokenValues({
        additionalData: {
          'recurring.recurringDetailReference': 'token_reference',
          cardSummary: '4242',
          'recurring.shopperReference': 'partner_reference',
        },
      }),
    ).toEqual({
      providerRef: 'token_reference',
      paymentDetails: '4242',
      adyenShopperReference: 'partner_reference',
    });
  });

  test('no recurring detail means no token values', () => {
    expect(extractTokenValues({ additionalData: { cardSummary: '4242' } })).toEqual({});
  });

  test('missing additional data or shopper reference throws', () => {
    expect(() => extractTokenValues({})).toThrow();
    expect(() =>
      extractTokenValues({
        additionalData: { 'recurring.recurringDetailReference': 'token' },
      }),
    ).toThrow();
  });
});

describe('mapPaymentMethodCode', () => {
  test('maps known codes and keeps unknown ones', () => {
    expect(mapPaymentMethodCode('mastercard')).toBe('mc');
    expect(mapPaymentMethodCode('card')).toBe('card');
  });
});

describe('planUpdates', () => {
  const base = {
    reference: 'Test Transaction',
    captureManually: false,
    hasSourceTransaction: false,
  };

  test('a successful authorisation is done and stores the psp reference', () => {
    expect(
      planUpdates({
        ...base,
        paymentData: {
          eventCode: 'AUTHORISATION',
          pspReference: 'PSP1',
          resultCode: 'Authorised',
          paymentMethod: { type: 'scheme', brand: 'visa' },
        },
      }),
    ).toEqual({
      providerReference: 'PSP1',
      paymentMethodCode: 'visa',
      mappedPaymentMethodCode: 'visa',
      state: 'done',
    });
  });

  test('manual capture authorizes instead of done', () => {
    expect(
      planUpdates({
        ...base,
        captureManually: true,
        paymentData: { eventCode: 'AUTHORISATION', resultCode: 'Authorised' },
      }).state,
    ).toBe('authorized');
  });

  test('a capture under manual capture is done but keeps the psp reference', () => {
    const plan = planUpdates({
      ...base,
      captureManually: true,
      paymentData: { eventCode: 'CAPTURE', pspReference: 'PSP2', resultCode: 'Authorised' },
    });
    expect(plan.state).toBe('done');
    expect(plan.providerReference).toBeUndefined();
  });

  test('a refund stores its psp reference', () => {
    expect(
      planUpdates({
        ...base,
        paymentData: { eventCode: 'REFUND', pspReference: 'PSP3', resultCode: 'Authorised' },
      }).providerReference,
    ).toBe('PSP3');
  });

  test('pending result codes map to pending', () => {
    for (const resultCode of [
      'ChallengeShopper',
      'IdentifyShopper',
      'Pending',
      'PresentToShopper',
      'Received',
      'RedirectShopper',
    ]) {
      expect(planUpdates({ ...base, paymentData: { resultCode } }).state).toBe('pending');
    }
  });

  test('a cancelled notification maps to cancel', () => {
    expect(planUpdates({ ...base, paymentData: { resultCode: 'Cancelled' } }).state).toBe('cancel');
  });

  test('no result code leaves the state untouched', () => {
    expect(planUpdates({ ...base, paymentData: { eventCode: 'CAPTURE' } }).state).toBeUndefined();
  });

  test('a refused payment is an error with the customer message', () => {
    const plan = planUpdates({ ...base, paymentData: { resultCode: 'Refused' } });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Your payment was refused. Please try again.');
  });

  test('an authorisation error sets an empty error message', () => {
    const plan = planUpdates({
      ...base,
      paymentData: { eventCode: 'AUTHORISATION', resultCode: 'Error' },
    });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('');
    expect(plan.warning).toContain('underwent an error');
  });

  test('a failed void on a child transaction is an error', () => {
    const plan = planUpdates({
      ...base,
      hasSourceTransaction: true,
      paymentData: { eventCode: 'CANCELLATION', resultCode: 'Error' },
    });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('The void of the transaction Test Transaction failed.');
  });

  test('a failed void on a source transaction only logs', () => {
    const plan = planUpdates({
      ...base,
      paymentData: { eventCode: 'CANCELLATION', resultCode: 'Error' },
    });
    expect(plan.state).toBeUndefined();
    expect(plan.logMessageOnLinkedDocuments).toBe(
      'The void of the transaction Test Transaction failed.',
    );
  });

  test('a failed capture on a child transaction is an error', () => {
    const plan = planUpdates({
      ...base,
      hasSourceTransaction: true,
      paymentData: { eventCode: 'CAPTURE', resultCode: 'Error' },
    });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('The capture of the transaction Test Transaction failed.');
  });

  test('a failed capture on a source transaction only logs', () => {
    const plan = planUpdates({
      ...base,
      paymentData: { eventCode: 'CAPTURE', resultCode: 'Error' },
    });
    expect(plan.state).toBeUndefined();
    expect(plan.logMessageOnLinkedDocuments).toBe(
      'The capture of the transaction Test Transaction failed.',
    );
  });

  test('an unsupported result code is an error with the Adyen prefix', () => {
    const plan = planUpdates({
      ...base,
      paymentData: { resultCode: 'SomethingNew' },
    });
    expect(plan.state).toBe('error');
    expect(plan.errorMessage).toBe('Adyen: Received data with invalid payment state: SomethingNew');
  });
});
