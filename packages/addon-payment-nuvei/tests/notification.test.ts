import { describe, expect, test } from 'bun:test';

import {
  CANCELED_MESSAGE,
  MISSING_STATE_MESSAGE,
  extractAmountData,
  extractReference,
  interpretPaymentData,
  mapPaymentMethodCode,
} from '@odoo/addon-payment-nuvei';

import { PAYMENT_DATA } from './fixtures';

// Expectations from addons/payment_nuvei/tests/test_payment_transaction.py
// (Odoo 20 @ 67611077d3ee), reduced to the decision the ORM would apply.
describe('_apply_updates (payment_transaction.py:108-154)', () => {
  test('an approved payment is done, ported from test_apply_updates_confirms_transaction', () => {
    const result = interpretPaymentData('nuvei', PAYMENT_DATA);
    expect(result?.outcome).toEqual({ state: 'done', stateMessage: null });
    expect(result?.providerReference).toBe('7110000000004858227');
    expect(result?.paymentMethodCode).toBe('card');
  });

  test('ppp_status OK alone is done', () => {
    const { Status: _status, ...withoutStatus } = PAYMENT_DATA;
    expect(interpretPaymentData('nuvei', withoutStatus)?.outcome.state).toBe('done');
  });

  test('a pending status is pending, case-insensitively', () => {
    expect(interpretPaymentData('nuvei', { ...PAYMENT_DATA, Status: 'PENDING' })?.outcome).toEqual({
      state: 'pending',
      stateMessage: null,
    });
  });

  test('an error status sets the reason message, ported from test_apply_updates_sets_transaction_in_error', () => {
    const result = interpretPaymentData('nuvei', {
      ...PAYMENT_DATA,
      Status: 'ERROR',
      Reason: 'Invalid Card',
    });
    expect(result?.outcome).toEqual({
      state: 'error',
      stateMessage: 'Reason: Invalid Card',
    });
  });

  test('each mapped error status is an error', () => {
    for (const status of ['DECLINED', 'error', 'Fail']) {
      expect(
        interpretPaymentData('nuvei', { ...PAYMENT_DATA, Status: status })?.outcome.state,
      ).toBe('error');
    }
  });

  test('an unknown status is an error, ported from test_apply_updates_sets_unknown_transaction_in_error', () => {
    const result = interpretPaymentData('nuvei', {
      ...PAYMENT_DATA,
      Status: '???',
      Reason: 'Invalid Card',
    });
    expect(result?.outcome).toEqual({
      state: 'error',
      stateMessage: "Received invalid transaction status ??? and reason 'Invalid Card'.",
    });
  });

  test('empty payment data cancels, ported from test_processing_payment_data_sets_transaction_to_cancel', () => {
    for (const empty of [{}, null, undefined]) {
      const result = interpretPaymentData('nuvei', empty);
      expect(result?.outcome).toEqual({ state: 'cancel', stateMessage: CANCELED_MESSAGE });
      expect(result?.providerReference).toBeNull();
    }
  });

  test('a missing status is an error', () => {
    const { Status: _status, ppp_status: _pppStatus, ...withoutStatus } = PAYMENT_DATA;
    expect(interpretPaymentData('nuvei', withoutStatus)?.outcome).toEqual({
      state: 'error',
      stateMessage: MISSING_STATE_MESSAGE,
    });
  });

  test('another provider delegates to super', () => {
    expect(interpretPaymentData('other', PAYMENT_DATA)).toBeNull();
  });
});

describe('_get_pm_from_code mapping (payment_provider.py:1256-1273)', () => {
  test('Nuvei-specific codes reverse to generic codes', () => {
    expect(mapPaymentMethodCode('cc_card')).toBe('card');
    expect(mapPaymentMethodCode('apmgw_OXXO_PAY')).toBe('oxxopay');
    expect(mapPaymentMethodCode('apmgw_Webpay')).toBe('webpay');
  });

  test('an unmapped code is kept for the caller to resolve', () => {
    expect(mapPaymentMethodCode('weird')).toBe('weird');
    expect(mapPaymentMethodCode('')).toBeNull();
    expect(mapPaymentMethodCode(undefined)).toBeNull();
  });
});

describe('_extract_reference (payment_transaction.py:102-106)', () => {
  test('Nuvei uses productId', () => {
    expect(extractReference('nuvei', { productId: 'S0001' })).toBe('S0001');
    expect(extractReference('nuvei', {})).toBeNull();
  });

  test('another provider uses the super reference', () => {
    expect(extractReference('other', { productId: 'S0001' }, 'R0001')).toBe('R0001');
  });
});

describe('_extract_amount_data (payment_transaction.py:156-170)', () => {
  test('amount, currency and currency precision', () => {
    expect(extractAmountData('nuvei', PAYMENT_DATA, 'card', 2)).toEqual({
      amount: 1111.11,
      currencyCode: 'USD',
      precisionDigits: 2,
    });
  });

  test('integer methods report zero precision', () => {
    expect(extractAmountData('nuvei', PAYMENT_DATA, 'webpay', 2)?.precisionDigits).toBe(0);
  });

  test('another provider delegates to super', () => {
    expect(extractAmountData('other', PAYMENT_DATA, 'card', 2)).toBeNull();
  });

  test('a missing amount raises like float(None)', () => {
    expect(() => extractAmountData('nuvei', {}, 'card', 2)).toThrow(
      /float\(\) argument must be a string or a real number/,
    );
  });
});
