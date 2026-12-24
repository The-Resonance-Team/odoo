import { describe, expect, test } from 'bun:test';

import {
  applyUpdates,
  extractAmountData,
  extractReference,
  genericPaymentMethodCode,
  PAYMENT_STATUS_MAPPING,
  paymentStatusForCode,
  pickTransactionData,
} from '@odoo/addon-payment-qfpay';

// tests/common.py's payment_data.
const paymentData = {
  out_trade_no: 'Test Transaction',
  txamt: '111111',
  txcurrcd: 'HKD',
  pay_type: '802801',
  syssn: '20261113000200020000000001',
  respcd: '0000',
};

describe('_extract_reference (payment_transaction.py:144-150)', () => {
  test('finds the reference (test_payment_transaction.py:23-26)', () => {
    expect(extractReference(paymentData)).toBe('Test Transaction');
  });
});

describe('_extract_amount_data (payment_transaction.py:193-205)', () => {
  test('returns amount and currency (test_payment_transaction.py:28-32)', () => {
    expect(extractAmountData(paymentData, 2)).toEqual({ amount: 1111.11, currency_code: 'HKD' });
  });
});

describe('_qfpay_query_transaction_data (payment_transaction.py:111-128)', () => {
  test('first entry', () => {
    expect(pickTransactionData({ data: [{ respcd: '0000' }, { respcd: '1143' }] })).toEqual({
      respcd: '0000',
    });
  });

  test('no entry gives null', () => {
    expect(pickTransactionData({ data: [] })).toBeNull();
    expect(pickTransactionData({})).toBeNull();
  });
});

describe('_get_pm_from_code (payment_provider.py:1256-1273)', () => {
  test('maps the QFPay code back to the generic method', () => {
    expect(genericPaymentMethodCode('802801')).toBe('card');
    expect(genericPaymentMethodCode('802001')).toBe('fps');
  });

  test('unmapped codes are kept', () => {
    expect(genericPaymentMethodCode('999999')).toBe('999999');
  });
});

describe('_apply_updates (payment_transaction.py:152-191)', () => {
  test('sets the provider reference', () => {
    expect(applyUpdates(paymentData).providerReference).toBe(paymentData.syssn);
  });

  test('sets the payment method from pay_type', () => {
    expect(applyUpdates(paymentData).paymentMethodCode).toBe('card');
  });

  test('confirms the transaction', () => {
    expect(applyUpdates(paymentData).state).toBe('done');
  });

  test('sets a pending transaction', () => {
    expect(applyUpdates({ ...paymentData, respcd: PAYMENT_STATUS_MAPPING.pending[0] }).state).toBe(
      'pending',
    );
  });

  test('cancels the transaction', () => {
    expect(applyUpdates({ ...paymentData, respcd: PAYMENT_STATUS_MAPPING.cancel[0] }).state).toBe(
      'cancel',
    );
  });

  test('errors the transaction with the QFPay message', () => {
    const update = applyUpdates({
      ...paymentData,
      respcd: PAYMENT_STATUS_MAPPING.error[0],
      errmsg: 'declined',
    });
    expect(update.state).toBe('error');
    expect(update.errorMessage).toBe(
      'An error occurred during the processing of your payment (code 1147: declined). Please try again.',
    );
  });

  test('the error message falls back to resperr', () => {
    const update = applyUpdates({
      ...paymentData,
      respcd: PAYMENT_STATUS_MAPPING.error[0],
      resperr: 'provider error',
    });
    expect(update.errorMessage).toBe(
      'An error occurred during the processing of your payment (code 1147: provider error). Please try again.',
    );
  });

  test('an unknown status becomes an error', () => {
    const update = applyUpdates({ ...paymentData, respcd: '9999' });
    expect(update.state).toBe('error');
    expect(update.errorMessage).toBe('Unknown status code: 9999');
  });
});

describe('paymentStatusForCode', () => {
  test('each mapping bucket, and unknown', () => {
    expect(paymentStatusForCode('0000')).toBe('done');
    expect(paymentStatusForCode('1143')).toBe('pending');
    expect(paymentStatusForCode('1142')).toBe('cancel');
    expect(paymentStatusForCode('1147')).toBe('error');
    expect(paymentStatusForCode('9999')).toBe('unknown');
  });
});
