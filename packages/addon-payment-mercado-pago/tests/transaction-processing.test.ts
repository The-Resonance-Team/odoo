import { describe, expect, test } from 'bun:test';

import {
  cardCreationPayload,
  customerEmail,
  customerIdFromSearch,
  errorMessage,
  extractAmountData,
  extractReference,
  mapPaymentMethodType,
  needsTokenCreation,
  paymentMethodCode,
  planApplyUpdates,
  tokenValues,
} from '@odoo/addon-payment-mercado-pago';

// payment_transaction.py:205-332 (Odoo 20 @ 67611077d3ee); the Odoo test file
// is addons/payment_mercado_pago/tests/test_payment_transaction.py.

describe('_apply_updates (:212-268)', () => {
  test('a missing payment id stops before any update', () => {
    expect(planApplyUpdates({ status: 'approved' })).toEqual({
      errorMessage: 'Received data with missing payment id.',
    });
  });

  // test_apply_updates_confirms_transaction
  test('an approved payment is done', () => {
    expect(planApplyUpdates({ id: 'P1', status: 'approved' })).toEqual({
      providerReference: 'P1',
      paymentMethodCode: '',
      state: 'done',
    });
  });

  test('refunded is also done', () => {
    expect(planApplyUpdates({ id: 'P1', status: 'refunded' }).state).toBe('done');
  });

  test('every pending status is pending', () => {
    for (const status of ['pending', 'in_process', 'in_mediation', 'authorized']) {
      expect(planApplyUpdates({ id: 'P1', status }).state).toBe('pending');
    }
  });

  test('cancelled and null are canceled', () => {
    expect(planApplyUpdates({ id: 'P1', status: 'cancelled' }).state).toBe('canceled');
    expect(planApplyUpdates({ id: 'P1', status: 'null' }).state).toBe('canceled');
  });

  test('a rejected payment carries the mapped error message', () => {
    expect(
      planApplyUpdates({
        id: 'P1',
        status: 'rejected',
        status_detail: 'cc_rejected_insufficient_amount',
      }),
    ).toEqual({
      providerReference: 'P1',
      paymentMethodCode: '',
      state: 'error',
      errorMessage: 'Your card has not enough funds.',
    });
  });

  test('a rejected payment without a known detail falls back', () => {
    expect(planApplyUpdates({ id: 'P1', status: 'rejected' }).errorMessage).toBe(
      'Payment was not processed, use another card or contact issuer.',
    );
    expect(
      planApplyUpdates({ id: 'P1', status: 'rejected', status_detail: 'unknown' }).errorMessage,
    ).toBe('Payment was not processed, use another card or contact issuer.');
  });

  // test_apply_updates_rejects_transaction (status 404)
  test('an unsupported status is an error but keeps the reference', () => {
    expect(planApplyUpdates({ id: 'P1', status: 404 })).toEqual({
      providerReference: 'P1',
      paymentMethodCode: '',
      state: 'error',
      errorMessage: 'Received data with invalid status: 404.',
    });
  });

  test('a missing status is an error after the reference update', () => {
    expect(planApplyUpdates({ id: 'P1' })).toEqual({
      providerReference: 'P1',
      paymentMethodCode: '',
      errorMessage: 'Received data with missing status.',
    });
  });

  test('card payments use the brand as payment method', () => {
    expect(
      planApplyUpdates({
        id: 'P1',
        status: 'approved',
        payment_type_id: 'credit_card',
        payment_method_id: 'visa',
      }).paymentMethodCode,
    ).toBe('visa');
  });

  test('other payment types map to their generic code', () => {
    expect(paymentMethodCode({ payment_type_id: 'digital_wallet' })).toBe('paypal');
    expect(paymentMethodCode({ payment_type_id: 'master' })).toBe('mastercard');
    expect(paymentMethodCode({ payment_type_id: 'mercado_pago' })).toBe('mercado_pago_wallet');
    expect(paymentMethodCode({ payment_type_id: 'ticket' })).toBe('ticket');
    expect(paymentMethodCode({})).toBe('');
  });

  test('a card without a brand keeps the current method (null)', () => {
    expect(paymentMethodCode({ payment_type_id: 'debit_card' })).toBeNull();
  });

  test('the first mapping wins', () => {
    expect(mapPaymentMethodType('credit_card')).toBe('card');
    expect(mapPaymentMethodType('unknown')).toBe('unknown');
  });
});

describe('_mercado_pago_get_error_msg (:322-332)', () => {
  test('a known status detail', () => {
    expect(errorMessage('cc_rejected_high_risk')).toBe(
      'We were unable to process your payment, please use another card.',
    );
  });

  test('an unknown or missing status detail falls back', () => {
    expect(errorMessage('nope')).toBe(
      'Payment was not processed, use another card or contact issuer.',
    );
    expect(errorMessage(null)).toBe(
      'Payment was not processed, use another card or contact issuer.',
    );
  });
});

describe('_extract_amount_data (:270-284)', () => {
  test('online redirect and direct read the item unit price', () => {
    for (const operation of ['online_redirect', 'online_direct']) {
      expect(
        extractAmountData(
          { additional_info: { items: [{ unit_price: 12.5 }] }, currency_id: 'COP' },
          operation,
        ),
      ).toEqual({ amount: 12.5, currency_code: 'COP', precision_digits: 0 });
    }
  });

  test('token and offline read transaction_amount', () => {
    for (const operation of ['online_token', 'offline']) {
      expect(extractAmountData({ transaction_amount: 7, currency_id: 'MXN' }, operation)).toEqual({
        amount: 7,
        currency_code: 'MXN',
        precision_digits: null,
      });
    }
  });

  test('a missing currency keeps null precision', () => {
    expect(extractAmountData({ transaction_amount: 7 }, 'offline')).toEqual({
      amount: 7,
      currency_code: null,
      precision_digits: null,
    });
  });

  test('a missing amount raises like float(None)', () => {
    expect(() => extractAmountData({}, 'offline')).toThrow();
    expect(() => extractAmountData({}, 'online_redirect')).toThrow();
  });
});

describe('_extract_reference (:205-210)', () => {
  test('reads external_reference', () => {
    expect(extractReference({ external_reference: 'REF' })).toBe('REF');
    expect(extractReference({})).toBeUndefined();
  });
});

describe('_extract_token_values (:286-320)', () => {
  test('only a payment with a token creates one', () => {
    expect(needsTokenCreation({ token: 'tok' })).toBe(true);
    expect(needsTokenCreation({})).toBe(false);
    expect(needsTokenCreation({ token: null })).toBe(false);
  });

  test('the customer email comes from the payer', () => {
    expect(customerEmail({ payer: { email: 'a@b.c' } })).toBe('a@b.c');
    expect(() => customerEmail({ payer: {} })).toThrow();
    expect(() => customerEmail({})).toThrow();
  });

  test('the first search result wins, no result means creation', () => {
    expect(customerIdFromSearch({ results: [{ id: 11 }, { id: 12 }] })).toBe(11);
    expect(customerIdFromSearch({ results: [] })).toBeNull();
    expect(customerIdFromSearch({})).toBeNull();
  });

  test('the card payload truncates the issuer id like int()', () => {
    expect(
      cardCreationPayload({ token: 'tok', issuer_id: '71', payment_method_id: 'visa' }),
    ).toEqual({ token: 'tok', issuer_id: 71, payment_method_id: 'visa' });
    expect(
      cardCreationPayload({ token: 'tok', issuer_id: 71.9, payment_method_id: 'visa' }).issuer_id,
    ).toBe(71);
    expect(() => cardCreationPayload({ token: 'tok', payment_method_id: 'visa' })).toThrow();
    expect(() => cardCreationPayload({ issuer_id: 1, payment_method_id: 'visa' })).toThrow();
    expect(() => cardCreationPayload({ token: 'tok', issuer_id: 1 })).toThrow();
  });

  test('the values written on the token', () => {
    expect(tokenValues('customer-1', { id: 'card-1', last_four_digits: '4242' })).toEqual({
      mercado_pago_customer_id: 'customer-1',
      payment_details: '4242',
      provider_ref: 'card-1',
    });
  });
});
