import { describe, expect, test } from 'bun:test';

import {
  applyPaymentUpdates,
  extractAmountData,
  extractPaymentMethodData,
  extractReference,
  extractTokenValues,
  mapPaymentMethodCode,
} from '@odoo/addon-payment-worldline';

import {
  PAYMENT_DATA,
  PAYMENT_DATA_EXPIRED_CARD,
  PAYMENT_DATA_INSUFFICIENT_FUNDS,
  REFERENCE,
} from './worldline-fixtures';

const PROVIDER = 'worldline';

// tests/test_worldline.py builds the cancelled notification from the captured
// payment output.
const PAYMENT_DATA_CANCELLED = {
  payment: {
    paymentOutput: PAYMENT_DATA.payment.paymentOutput,
    hostedCheckoutSpecificOutput: { hostedCheckoutId: '123456789' },
    status: 'CANCELLED',
    statusOutput: { errors: [{ errorCode: '30171001' }] },
  },
};

function paymentWith(overrides: Record<string, unknown>) {
  return { payment: { paymentOutput: {}, status: 'CAPTURED', ...overrides } };
}

describe('_apply_updates (payment_transaction.py)', () => {
  test('a captured payment is done (test_webhook_notification_confirms_transaction)', () => {
    expect(
      applyPaymentUpdates({
        providerCode: PROVIDER,
        paymentData: PAYMENT_DATA,
        operation: 'redirect',
      }),
    ).toEqual({
      providerReference: '1234567890',
      paymentProductId: 1,
      paymentMethodCode: 'visa',
      hasTokenData: true,
      status: 'CAPTURED',
      state: 'done',
      stateMessage: '',
      errorCode: null,
    });
  });

  test('a rejected payment with insufficient funds is an error', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: PAYMENT_DATA_INSUFFICIENT_FUNDS,
      operation: 'redirect',
    });
    expect(update?.state).toBe('error');
    expect(update?.stateMessage).toBe('Transaction declined with error code 30511001.');
    expect(update?.providerReference).toBe('7777777000');
    expect(update?.paymentMethodCode).toBe('mastercard');
    expect(update?.errorCode).toBe('30511001');
  });

  test('a rejected expired card is an error', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: PAYMENT_DATA_EXPIRED_CARD,
      operation: 'redirect',
    });
    expect(update?.state).toBe('error');
    expect(update?.stateMessage).toBe('Transaction declined with error code 30331001.');
    expect(update?.providerReference).toBe('9999999999');
  });

  test('a cancelled payment is cancelled', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: PAYMENT_DATA_CANCELLED,
      operation: 'redirect',
    });
    expect(update?.state).toBe('cancel');
    expect(update?.stateMessage).toBe('Transaction cancelled with error code 30171001.');
  });

  test('a missing status is an error', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({ status: undefined }),
      operation: 'redirect',
    });
    expect(update?.state).toBe('error');
    expect(update?.stateMessage).toBe('Received data with missing payment state.');
  });

  test('an authorization request on a token flow is an error carrying the status', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({ status: 'AUTHORIZATION_REQUESTED' }),
      operation: 'online_token',
    });
    expect(update?.state).toBe('error');
    expect(update?.stateMessage).toBe('AUTHORIZATION_REQUESTED');
  });

  test('an authorization request on a redirect flow stays pending', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({ status: 'AUTHORIZATION_REQUESTED' }),
      operation: 'online_redirect',
    });
    expect(update?.state).toBe('pending');
  });

  test('a captured validation with token data is done', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({
        status: 'PENDING_CAPTURE',
        paymentOutput: { cardPaymentMethodSpecificOutput: { token: 'tok' } },
      }),
      operation: 'validation',
    });
    expect(update?.state).toBe('done');
  });

  test('a pending validation without token data stays pending', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({ status: 'PENDING_CAPTURE' }),
      operation: 'validation',
    });
    expect(update?.state).toBe('pending');
  });

  test('an unknown status is an error naming it', () => {
    const update = applyPaymentUpdates({
      providerCode: PROVIDER,
      paymentData: paymentWith({ status: 'UNKNOWN' }),
      operation: 'redirect',
    });
    expect(update?.state).toBe('error');
    expect(update?.stateMessage).toBe(
      'Received invalid transaction status UNKNOWN with error code None.',
    );
  });

  test('another provider delegates to the base implementation', () => {
    expect(
      applyPaymentUpdates({
        providerCode: 'custom',
        paymentData: PAYMENT_DATA,
        operation: 'redirect',
      }),
    ).toBeNull();
  });
});

describe('_extract_reference (payment_transaction.py)', () => {
  test('reads the merchant reference', () => {
    expect(extractReference(PROVIDER, PAYMENT_DATA)).toBe(REFERENCE);
  });

  test('reads it under a separate paymentResult', () => {
    expect(extractReference(PROVIDER, PAYMENT_DATA_INSUFFICIENT_FUNDS)).toBe(REFERENCE);
  });

  test('missing references give the empty string', () => {
    expect(extractReference(PROVIDER, {})).toBe('');
  });

  test('another provider delegates', () => {
    expect(extractReference('custom', PAYMENT_DATA)).toBeNull();
  });
});

describe('_extract_amount_data (payment_transaction.py)', () => {
  test('converts the minor amount to major units', () => {
    expect(
      extractAmountData({ providerCode: PROVIDER, paymentData: PAYMENT_DATA, decimalPlaces: 2 }),
    ).toEqual({ amount: 1111.11, currencyCode: 'EUR' });
  });

  test('a zero-decimal currency keeps the amount', () => {
    expect(
      extractAmountData({ providerCode: PROVIDER, paymentData: PAYMENT_DATA, decimalPlaces: 0 }),
    ).toEqual({ amount: 111111, currencyCode: 'EUR' });
  });

  test('a missing amount is zero', () => {
    expect(
      extractAmountData({ providerCode: PROVIDER, paymentData: {}, decimalPlaces: 2 }),
    ).toEqual({ amount: 0, currencyCode: null });
  });

  test('another provider delegates', () => {
    expect(
      extractAmountData({ providerCode: 'custom', paymentData: PAYMENT_DATA, decimalPlaces: 2 }),
    ).toBeNull();
  });
});

describe('_worldline_extract_payment_method_data (payment_transaction.py)', () => {
  test('prefers the card output', () => {
    expect(extractPaymentMethodData(PAYMENT_DATA.payment)).toEqual({
      paymentProductId: 1,
      card: { cardNumber: '******4242' },
      token: 'whateverToken',
    });
  });

  test('falls back to the redirect output', () => {
    expect(
      extractPaymentMethodData({
        paymentOutput: { redirectPaymentMethodSpecificOutput: { paymentProductId: 809 } },
      }),
    ).toEqual({ paymentProductId: 809 });
  });

  test('no output is an empty object', () => {
    expect(extractPaymentMethodData({})).toEqual({});
  });
});

describe('payment.provider._get_pm_from_code mapping', () => {
  test('maps a Worldline product id to its generic code', () => {
    expect(mapPaymentMethodCode(1)).toBe('visa');
    expect(mapPaymentMethodCode(809)).toBe('ideal');
  });

  test('an unknown code is returned unchanged', () => {
    expect(mapPaymentMethodCode(999)).toBe(999);
    expect(mapPaymentMethodCode(null)).toBeNull();
  });

  test('a duplicate mapping keeps the last generic code, like the dict comprehension', () => {
    expect(mapPaymentMethodCode(1, { first: 1, second: 1 })).toBe('second');
  });
});

describe('_extract_token_values (payment_transaction.py)', () => {
  test('returns the token and the last four card digits', () => {
    expect(extractTokenValues({ providerCode: PROVIDER, paymentData: PAYMENT_DATA })).toEqual({
      paymentDetails: '4242',
      providerRef: 'whateverToken',
    });
  });

  test('no token in the payment method data gives null', () => {
    expect(
      extractTokenValues({
        providerCode: PROVIDER,
        paymentData: { payment: { paymentOutput: { redirectPaymentMethodSpecificOutput: {} } } },
      }),
    ).toBeNull();
  });

  test('another provider delegates', () => {
    expect(extractTokenValues({ providerCode: 'custom', paymentData: PAYMENT_DATA })).toBeNull();
  });
});
