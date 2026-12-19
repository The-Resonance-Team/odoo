import { describe, expect, test } from 'bun:test';

import {
  buildActionFeedbackNotification,
  buildChildTransactionValues,
  buildChildTransactionsAction,
  buildPaymentDataAction,
  buildRefundAction,
  checkRefundable,
  checkVoidable,
  getReceivedMessage,
  getSentMessage,
  getStatusMessage,
  PROVIDER_MESSAGE_DEFAULTS,
  resolveOperationAmount,
  shouldOpenCaptureWizard,
} from '../index';

const now = new Date('2011-11-02T12:00:21Z');

describe('transaction messages (payment_transaction.py:1516-1597)', () => {
  test('sent messages depend on the operation', () => {
    expect(
      getSentMessage({
        operation: 'online_redirect',
        reference: 'TX',
        formattedAmount: '€10.00',
      }),
    ).toBe('The transaction TX of €10.00 has been initiated.');
    expect(
      getSentMessage({ operation: 'refund', reference: 'R-TX', formattedAmount: '€10.00' }),
    ).toBe('The refund R-TX of €10.00 has been initiated.');
    expect(
      getSentMessage({ operation: 'validation', reference: 'V-1', formattedAmount: '€0.00' }),
    ).toBeNull();
  });

  test('received messages follow the state', () => {
    const base = {
      operation: 'online_direct' as const,
      reference: 'TX',
      formattedAmount: '€10.00',
    };
    expect(getReceivedMessage({ ...base, state: 'done' })).toBe(
      'The transaction TX of €10.00 has been confirmed.',
    );
    expect(getReceivedMessage({ ...base, state: 'pending' })).toBe(
      'The transaction TX of €10.00 is pending.',
    );
    expect(getReceivedMessage({ ...base, operation: 'refund', state: 'done' })).toContain(
      'The refund',
    );
    expect(getReceivedMessage({ ...base, state: 'error', stateMessage: 'declined' })).toBe(
      'The transaction TX of €10.00 encountered an error.<br/>declined',
    );
    expect(getReceivedMessage({ ...base, operation: 'validation', state: 'done' })).toBeNull();
    expect(getReceivedMessage({ ...base, state: 'draft' })).toBeNull();
  });

  test('status messages map the state', () => {
    const base = {
      operation: 'online_direct' as const,
      state: 'pending' as const,
      stateMessage: '',
      providerMessages: PROVIDER_MESSAGE_DEFAULTS,
    };
    expect(getStatusMessage(base)).toBe(PROVIDER_MESSAGE_DEFAULTS.pendingMsg);
    expect(getStatusMessage({ ...base, state: 'authorized' })).toBe(
      PROVIDER_MESSAGE_DEFAULTS.authMsg,
    );
    expect(getStatusMessage({ ...base, state: 'draft' })).toBe(
      '<p>Your payment has not been processed yet.</p>',
    );
    expect(getStatusMessage({ ...base, state: 'error', stateMessage: 'declined' })).toBe(
      '<p>An error occurred during the processing of your payment.</p><p>declined</p>',
    );
  });

  test('validation transactions have their own status messages', () => {
    const base = {
      operation: 'validation' as const,
      stateMessage: 'declined',
      providerMessages: PROVIDER_MESSAGE_DEFAULTS,
    };
    expect(getStatusMessage({ ...base, state: 'done' })).toBe(
      '<p>Your payment method has been saved.</p>',
    );
    expect(getStatusMessage({ ...base, state: 'error' })).toContain('declined');
    expect(getStatusMessage({ ...base, state: 'authorized' })).toBeUndefined();
  });
});

describe('transaction actions (payment_transaction.py:347-484)', () => {
  test('the capture wizard opens only for partial capture providers', () => {
    expect(shouldOpenCaptureWizard(['full_only'])).toBe(false);
    expect(shouldOpenCaptureWizard(['full_only', 'partial'])).toBe(true);
    expect(shouldOpenCaptureWizard([])).toBe(false);
  });

  test('void and refund require their states', () => {
    expect(checkVoidable(['authorized', 'authorized'])).toBeNull();
    expect(checkVoidable(['authorized', 'pending'])).toContain('Only authorized');
    expect(checkRefundable(['done'])).toBeNull();
    expect(checkRefundable(['done', 'authorized'])).toContain('Only confirmed');
  });

  test('the feedback notification reports failures', () => {
    expect(buildActionFeedbackNotification([])).toMatchObject({
      tag: 'display_notification',
      params: {
        type: 'success',
        message: 'Your payment operation has been successfully submitted.',
      },
    });
    expect(buildActionFeedbackNotification(['A', 'B'])).toMatchObject({
      params: {
        type: 'danger',
        message: 'Your payment operation could not be completed for following transactions: A, B',
      },
    });
  });

  test('refund and payment data actions switch on the count', () => {
    expect(buildRefundAction(1, [5], 10)).toMatchObject({ res_id: 5, view_mode: 'form' });
    expect(buildRefundAction(2, [5, 6], 10)).toMatchObject({
      view_mode: 'list,form',
      domain: [['source_transaction_id', '=', 10]],
    });
    expect(buildPaymentDataAction(1, [9], 10)).toMatchObject({ res_id: 9, view_mode: 'form' });
    expect(buildPaymentDataAction(2, [9], 10).view_mode).toBe('list,form');
    expect(buildChildTransactionsAction(10)).toMatchObject({
      domain: [['source_transaction_id', '=', 10]],
    });
  });
});

describe('child transactions (payment_transaction.py:904-927)', () => {
  const source = {
    id: 1,
    reference: 'TX',
    providerId: 2,
    providerCode: 'none',
    paymentMethodId: 3,
    currencyId: 4,
    tokenId: null,
    partnerId: 5,
    operation: 'online_direct' as const,
  };

  test('a falsy requested amount falls back to the source amount', () => {
    expect(resolveOperationAmount(0, 100)).toBe(100);
    expect(resolveOperationAmount(null, 100)).toBe(100);
    expect(resolveOperationAmount(11.11, 100)).toBe(11.11);
  });

  test('a refund is negative, prefixed and typed', () => {
    expect(
      buildChildTransactionValues(source, 50, {
        isRefund: true,
        existingReferences: ['TX'],
        now,
      }),
    ).toEqual({
      providerId: 2,
      paymentMethodId: 3,
      reference: 'R-TX',
      amount: -50,
      currencyId: 4,
      tokenId: null,
      operation: 'refund',
      sourceTransactionId: 1,
      partnerId: 5,
    });
  });

  test('a partial capture is prefixed with P- and keeps the operation', () => {
    const values = buildChildTransactionValues(source, 50, {
      existingReferences: [],
      now,
    });
    expect(values.reference).toBe('P-TX');
    expect(values.amount).toBe(50);
    expect(values.operation).toBe('online_direct');
  });

  test('an existing refund reference gets a sequence number', () => {
    expect(
      buildChildTransactionValues(source, 50, {
        isRefund: true,
        existingReferences: ['R-TX'],
        now,
      }).reference,
    ).toBe('R-TX-1');
  });
});
