import { describe, expect, test } from 'bun:test';

import {
  checkRefundAmount,
  computeAmountAvailableForRefund,
  computeDefaultAmountToRefund,
  computeHasPendingRefund,
  computeRefundedAmount,
  computeRefundWizardValues,
  computeRefundsCount,
  computeSupportRefund,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/ and the Odoo refund tests
// in tests/test_account_payment.py.

describe('computeAmountAvailableForRefund (account_payment.py:50-71)', () => {
  const base = {
    hasTransaction: true,
    providerSupportRefund: 'partial' as const,
    paymentMethodSupportRefund: 'partial' as const,
    transactionOperation: 'online_redirect',
    paymentAmount: 100,
    refundPaymentAmounts: [],
  };

  test('no transaction gives zero (test_no_amount_available_for_refund_when_no_tx)', () => {
    expect(computeAmountAvailableForRefund({ ...base, hasTransaction: false })).toBe(0);
  });

  test('an unsupported provider or method gives zero (test_no_amount_available_for_refund_when_not_supported)', () => {
    expect(computeAmountAvailableForRefund({ ...base, providerSupportRefund: 'none' })).toBe(0);
    expect(computeAmountAvailableForRefund({ ...base, paymentMethodSupportRefund: 'none' })).toBe(
      0,
    );
  });

  test('a refund transaction cannot be refunded again', () => {
    expect(computeAmountAvailableForRefund({ ...base, transactionOperation: 'refund' })).toBe(0);
  });

  test('the full amount is available when nothing is confirmed refunded', () => {
    expect(computeAmountAvailableForRefund(base)).toBe(100);
  });

  test('pending refunds create no payment, so they do not reduce the amount', () => {
    // Only payments of confirmed (done) refund transactions are summed.
    expect(computeAmountAvailableForRefund({ ...base, refundPaymentAmounts: [] })).toBe(100);
  });

  test('a full confirmed refund leaves zero and a partial one leaves the rest', () => {
    expect(computeAmountAvailableForRefund({ ...base, refundPaymentAmounts: [-100] })).toBe(0);
    expect(computeAmountAvailableForRefund({ ...base, refundPaymentAmounts: [-10] })).toBe(90);
  });

  test('the refunded sum is absolute, so its sign does not matter', () => {
    expect(computeAmountAvailableForRefund({ ...base, refundPaymentAmounts: [-10, -5] })).toBe(85);
  });
});

describe('computeRefundsCount (account_payment.py:94-105)', () => {
  test('only refund operations are counted, per source payment', () => {
    const counts = computeRefundsCount([
      { sourcePaymentId: 1n, operation: 'online_redirect' },
      { sourcePaymentId: 1n, operation: 'online_direct' },
      { sourcePaymentId: 1n, operation: 'online_token' },
      { sourcePaymentId: 1n, operation: 'validation' },
      { sourcePaymentId: 1n, operation: 'refund' },
      { sourcePaymentId: 2n, operation: 'refund' },
      { sourcePaymentId: 2n, operation: 'refund' },
      { sourcePaymentId: null, operation: 'refund' },
    ]);
    expect(counts.get(1n)).toBe(1);
    expect(counts.get(2n)).toBe(2);
    expect(counts.size).toBe(2);
  });
});

describe('refund wizard computes (payment_refund_wizard.py:38-80)', () => {
  test('the amount must be positive and at most the available amount', () => {
    expect(checkRefundAmount(0, 10)).toEqual({ ok: false, max: 10 });
    expect(checkRefundAmount(-1, 10)).toEqual({ ok: false, max: 10 });
    expect(checkRefundAmount(11, 10)).toEqual({ ok: false, max: 10 });
    expect(checkRefundAmount(10, 10)).toEqual({ ok: true });
  });

  test('the refunded amount is the payment minus what is available', () => {
    expect(computeRefundedAmount(100, 90)).toBe(10);
  });

  test('the default refund amount is the available amount', () => {
    expect(computeDefaultAmountToRefund(90)).toBe(90);
  });

  test('the wizard values carry the transaction, payment and available amount', () => {
    expect(computeRefundWizardValues(3n, 100, 90)).toEqual({
      transactionId: 3n,
      paymentAmount: 100,
      amountAvailableForRefund: 90,
    });
  });

  test('support refund is the weakest of the provider and the method', () => {
    const partial = { supportRefund: 'partial' as const };
    const fullOnly = { supportRefund: 'full_only' as const };
    const none = { supportRefund: 'none' as const };
    expect(computeSupportRefund('partial', null, partial)).toBe('partial');
    expect(computeSupportRefund('none', null, partial)).toBe('none');
    expect(computeSupportRefund('partial', null, none)).toBe('none');
    expect(computeSupportRefund('full_only', null, partial)).toBe('full_only');
    // The primary method's support replaces the method's.
    expect(computeSupportRefund('partial', fullOnly, partial)).toBe('full_only');
    expect(computeSupportRefund('partial', partial, none)).toBe('partial');
  });

  test('a pending refund is any pending transaction', () => {
    expect(computeHasPendingRefund(0)).toBe(false);
    expect(computeHasPendingRefund(1)).toBe(true);
  });
});
