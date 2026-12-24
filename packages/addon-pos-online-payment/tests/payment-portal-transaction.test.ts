import { describe, expect, test } from 'bun:test';

import {
  AMOUNT_CHANGED,
  checkOnlinePaymentTransaction,
  confirmationMatchesOrder,
  confirmationState,
  confirmationTransactionValues,
  initialPayConfirmationContext,
  INVALID_CURRENCY,
  INVALID_FLOW,
  INVALID_PROVIDER,
  INVALID_TOKEN,
  NOTHING_TO_PAY,
  PARTNER_MISMATCH,
  PAYMENT_ALREADY_PROCESSING,
  PAYMENT_OPTION_REQUIRED,
  PAYMENT_FLOWS,
  prepareTransactionKwargs,
  TRANSACTION_ALLOWED_EXTRA_KEYS,
  TOKENIZATION_NOT_AVAILABLE,
  transactionLandingRoute,
  VALIDATION_PAYMENT_NOT_ALLOWED,
} from '@odoo/addon-pos-online-payment';

import type { OnlinePaymentTransactionRequest } from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/controllers/payment_portal.py
// (Odoo 20 @ 67611077d3ee).
const request: OnlinePaymentTransactionRequest = {
  isValidation: false,
  expectedPartnerId: 5,
  loggedIn: true,
  tokenizationRequested: false,
  flow: 'direct',
  currencyActive: true,
  amountToPay: 10,
  rounding: 0.01,
  pendingTransactionExists: false,
  overridePendingPayment: false,
  amount: 10,
  paymentOptionId: 1,
  providerId: 2,
  allowedProviderIds: [2],
  allowedTokenIds: [],
};

describe('pos_order_pay_transaction checks (payment_portal.py:170-283)', () => {
  test('the happy path', () => {
    expect(checkOnlinePaymentTransaction(request)).toEqual({ kind: 'ok' });
  });

  test('a validation payment is refused first', () => {
    expect(
      checkOnlinePaymentTransaction({ ...request, isValidation: true, providedPartnerId: 6 }),
    ).toEqual({ kind: 'error', message: VALIDATION_PAYMENT_NOT_ALLOWED });
  });

  test('a partner different from the expected one is refused', () => {
    expect(checkOnlinePaymentTransaction({ ...request, providedPartnerId: 6 })).toEqual({
      kind: 'error',
      message: PARTNER_MISMATCH,
    });
    expect(checkOnlinePaymentTransaction({ ...request, providedPartnerId: 5 })).toEqual({
      kind: 'ok',
    });
    expect(checkOnlinePaymentTransaction({ ...request, providedPartnerId: null })).toEqual({
      kind: 'ok',
    });
  });

  test('tokenization needs a logged in customer', () => {
    expect(
      checkOnlinePaymentTransaction({
        ...request,
        loggedIn: false,
        tokenizationRequested: true,
      }),
    ).toEqual({ kind: 'error', message: TOKENIZATION_NOT_AVAILABLE });
    expect(checkOnlinePaymentTransaction({ ...request, loggedIn: false, flow: 'token' })).toEqual({
      kind: 'error',
      message: TOKENIZATION_NOT_AVAILABLE,
    });
  });

  test('an inactive currency is refused', () => {
    expect(checkOnlinePaymentTransaction({ ...request, currencyActive: false })).toEqual({
      kind: 'error',
      message: INVALID_CURRENCY,
    });
  });

  test('nothing to pay is an error response, not an exception', () => {
    expect(
      checkOnlinePaymentTransaction({ ...request, amountToPay: 0, exitRoute: '/exit' }),
    ).toEqual({
      kind: 'response',
      response: {
        state: 'error',
        state_message: NOTHING_TO_PAY,
        exit_route: '/exit',
        pos_online_payment_nothing_to_pay: true,
      },
    });
  });

  test('a pending payment is a conflict unless overridden', () => {
    const check = checkOnlinePaymentTransaction({
      ...request,
      pendingTransactionExists: true,
    });
    expect(check.kind).toBe('response');
    if (check.kind === 'response') {
      expect(check.response.state_message).toBe(PAYMENT_ALREADY_PROCESSING);
      expect(check.response.pos_online_payment_conflict).toBe(true);
    }
    expect(
      checkOnlinePaymentTransaction({
        ...request,
        pendingTransactionExists: true,
        overridePendingPayment: true,
      }),
    ).toEqual({ kind: 'ok' });
  });

  test('the amount must be the amount to pay', () => {
    expect(checkOnlinePaymentTransaction({ ...request, amount: 9 })).toEqual({
      kind: 'error',
      message: AMOUNT_CHANGED,
    });
    expect(checkOnlinePaymentTransaction({ ...request, amount: 10.004 })).toEqual({
      kind: 'ok',
    });
  });

  test('a payment option is required', () => {
    expect(checkOnlinePaymentTransaction({ ...request, paymentOptionId: null })).toEqual({
      kind: 'error',
      message: PAYMENT_OPTION_REQUIRED,
    });
  });

  test('the flow must be redirect, direct or token', () => {
    expect(checkOnlinePaymentTransaction({ ...request, flow: 'other' })).toEqual({
      kind: 'error',
      message: INVALID_FLOW,
    });
    expect(checkOnlinePaymentTransaction({ ...request, flow: null })).toEqual({
      kind: 'error',
      message: INVALID_FLOW,
    });
  });

  test('a token flow checks the token, other flows the provider', () => {
    expect(
      checkOnlinePaymentTransaction({ ...request, flow: 'token', paymentOptionId: 4 }),
    ).toEqual({ kind: 'error', message: INVALID_TOKEN });
    expect(
      checkOnlinePaymentTransaction({
        ...request,
        flow: 'token',
        paymentOptionId: 4,
        allowedTokenIds: [4],
      }),
    ).toEqual({ kind: 'ok' });
    expect(checkOnlinePaymentTransaction({ ...request, flow: 'redirect', providerId: 3 })).toEqual({
      kind: 'error',
      message: INVALID_PROVIDER,
    });
    expect(
      checkOnlinePaymentTransaction({ ...request, flow: 'redirect', providerId: null }),
    ).toEqual({ kind: 'error', message: INVALID_PROVIDER });
  });
});

describe('transaction route constants (payment_portal.py:170-283)', () => {
  test('the accepted flows and the extra allowed key', () => {
    expect(PAYMENT_FLOWS).toEqual(['redirect', 'direct', 'token']);
    expect(TRANSACTION_ALLOWED_EXTRA_KEYS).toEqual(['override_pending_payment']);
  });
});

describe('transaction kwargs preparation (payment_portal.py:240-262)', () => {
  test('the partner wins, tokenize is off for a logged out customer', () => {
    const kwargs = {
      amount: 10,
      pos_order_id: 99,
      custom_create_values: { something: 1 },
      reference_prefix: '/',
    };
    expect(
      prepareTransactionKwargs(kwargs, {
        partnerId: 5,
        partnerPhone: '123',
        posOrderId: 42,
        loggedIn: false,
        currencyId: 1,
      }),
    ).toEqual({
      amount: 10,
      partner_id: 5,
      partner_phone: '123',
      custom_create_values: { pos_order_id: 42, tokenize: false },
      currency_id: 1,
      reference_prefix: null,
    });
    expect(kwargs).toEqual({
      amount: 10,
      pos_order_id: 99,
      custom_create_values: { something: 1 },
      reference_prefix: '/',
    });
  });

  test('a logged in customer keeps tokenization available', () => {
    const result = prepareTransactionKwargs(
      {},
      { partnerId: 5, partnerPhone: null, posOrderId: 42, loggedIn: true, currencyId: 1 },
    );
    expect(result.custom_create_values).toEqual({ pos_order_id: 42 });
  });

  test('the landing route of the created transaction', () => {
    expect(transactionLandingRoute(42, 'tok', null, 9)).toBe(
      '/pos/pay/confirmation/42?access_token=tok&tx_id=9',
    );
  });
});

describe('pos_order_pay_confirmation (payment_portal.py:285-336)', () => {
  test('the initial context is an error page with its pay route', () => {
    expect(initialPayConfirmationContext(42, 'tok')).toEqual({
      state: 'error',
      exit_route: null,
      pay_route: '/pos/pay/42?access_token=tok',
    });
  });

  test('the transaction must belong to the order', () => {
    expect(confirmationMatchesOrder(42, 42)).toBe(true);
    expect(confirmationMatchesOrder(43, 42)).toBe(false);
    expect(confirmationMatchesOrder(null, 42)).toBe(false);
    expect(confirmationMatchesOrder(undefined, undefined)).toBe(false);
  });

  test('the values read from the order and the transaction', () => {
    expect(
      confirmationTransactionValues({
        posOrderId: 42,
        orderReference: 'Order 1',
        txReference: 'TX-1',
        amount: 10,
        providerName: 'Demo',
      }),
    ).toEqual({
      pos_order_id: 42,
      order_reference: 'Order 1',
      tx_reference: 'TX-1',
      amount: 10,
      provider_name: 'Demo',
    });
  });

  test('only an authorized or done transaction is a success', () => {
    expect(confirmationState('authorized')).toBe('success');
    expect(confirmationState('done')).toBe('success');
    expect(confirmationState('pending')).toBe('tx_error');
    expect(confirmationState('cancel')).toBe('tx_error');
  });
});
