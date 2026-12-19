import { describe, expect, test } from 'bun:test';

import {
  ALLOWED_SOURCE_STATES,
  buildStateUpdate,
  canUpdateState,
  checkWriteAllowed,
  classifyByState,
  computeSourceTransactionState,
  findAuthorizedStateUnsupported,
  isTokenAllowed,
  planProcessing,
  validateAmount,
} from '../index';

// Source: addons/payment/models/payment_transaction.py state setters and
// amount validation, plus tests/test_payment_transaction.py.

describe('transaction state updates (payment_transaction.py:1133-1400)', () => {
  test('the allowed source states match each setter', () => {
    expect(ALLOWED_SOURCE_STATES.pending).toEqual(['draft']);
    expect(ALLOWED_SOURCE_STATES.authorized).toEqual(['draft', 'pending']);
    expect(ALLOWED_SOURCE_STATES.done).toEqual(['draft', 'pending', 'authorized', 'error']);
    expect(ALLOWED_SOURCE_STATES.cancel).toEqual(['draft', 'pending', 'authorized']);
    expect(ALLOWED_SOURCE_STATES.error).toEqual(['draft', 'pending', 'authorized']);
  });

  test('transactions are classified by source state', () => {
    const txs = [
      { id: 1, state: 'draft' as const },
      { id: 2, state: 'pending' as const },
      { id: 3, state: 'done' as const },
      { id: 4, state: 'cancel' as const },
    ];
    const classified = classifyByState(txs, ALLOWED_SOURCE_STATES.done, 'done');
    expect(classified.toProcess.map((tx) => tx.id)).toEqual([1, 2]);
    expect(classified.alreadyProcessed.map((tx) => tx.id)).toEqual([3]);
    expect(classified.wrongState.map((tx) => tx.id)).toEqual([4]);
  });

  test('an extra allowed state lets a transaction move again', () => {
    const txs = [{ id: 1, state: 'done' as const }];
    expect(classifyByState(txs, ['draft', 'done'], 'cancel').toProcess).toHaveLength(1);
    expect(canUpdateState('done', ['draft', 'done'], 'cancel')).toBe(true);
    expect(canUpdateState('done', ['draft'], 'cancel')).toBe(false);
  });

  test('a state update resets post-processing', () => {
    const now = new Date('2026-01-02T03:04:05Z');
    expect(buildStateUpdate('pending', 'waiting', now)).toEqual({
      state: 'pending',
      stateMessage: 'waiting',
      lastStateChange: now,
      isPostProcessed: false,
    });
  });

  test('authorized transactions need manual capture support', () => {
    expect(
      findAuthorizedStateUnsupported([
        { state: 'authorized', providerSupportManualCapture: null, providerName: 'Stripe' },
        { state: 'authorized', providerSupportManualCapture: 'partial', providerName: 'Adyen' },
        { state: 'authorized', providerSupportManualCapture: null, providerName: 'Stripe' },
        { state: 'done', providerSupportManualCapture: null, providerName: 'PayPal' },
      ]),
    ).toEqual(['Stripe']);
  });

  test('an archived token cannot be reused', () => {
    expect(isTokenAllowed(null)).toBe(true);
    expect(isTokenAllowed({ active: true })).toBe(true);
    expect(isTokenAllowed({ active: false })).toBe(false);
  });
});

describe('child transaction settles its source (payment_transaction.py:1402-1430)', () => {
  const done = { state: 'done' as const, operation: 'online_direct' as const };

  test('a fully captured source is done', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 100,
        currencyDecimalPlaces: 2,
        childOperation: 'online_direct',
        siblings: [
          { ...done, amount: 60 },
          { state: 'cancel', operation: 'online_direct', amount: 40 },
        ],
      }),
    ).toEqual({ targetState: 'done', processedAmount: 100 });
  });

  test('a fully voided source is canceled', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 100,
        currencyDecimalPlaces: 2,
        childOperation: 'online_direct',
        siblings: [{ state: 'cancel', operation: 'online_direct', amount: 100 }],
      }),
    ).toEqual({ targetState: 'cancel', processedAmount: 100 });
  });

  test('a partially processed source keeps its state', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 100,
        currencyDecimalPlaces: 2,
        childOperation: 'online_direct',
        siblings: [{ ...done, amount: 60 }],
      }),
    ).toBeNull();
  });

  test('siblings of another operation are ignored', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 100,
        currencyDecimalPlaces: 2,
        childOperation: 'refund',
        siblings: [{ ...done, amount: 100 }],
      }),
    ).toBeNull();
  });

  test('the sum is rounded half-to-even at the currency decimals', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 0.3,
        currencyDecimalPlaces: 2,
        childOperation: 'online_direct',
        siblings: [
          { ...done, amount: 0.1 },
          { ...done, amount: 0.2 },
        ],
      })?.targetState,
    ).toBe('done');
  });

  test('an empty sibling set counts as fully voided for a zero amount', () => {
    expect(
      computeSourceTransactionState({
        sourceAmount: 0,
        currencyDecimalPlaces: 2,
        childOperation: 'online_direct',
        siblings: [],
      }),
    ).toEqual({ targetState: 'cancel', processedAmount: 0 });
  });
});

describe('write guard (payment_transaction.py:301-312)', () => {
  test('direct writes are refused unless marked safe', () => {
    expect(checkWriteAllowed(false)).toContain('should not be updated directly');
    expect(checkWriteAllowed(true)).toBeNull();
  });
});

describe('processing plan (payment_transaction.py:984-1003)', () => {
  test('only authorized and done states validate and tokenize', () => {
    expect(planProcessing('done', true)).toEqual({ validateAmount: true, tokenize: true });
    expect(planProcessing('authorized', false)).toEqual({
      validateAmount: true,
      tokenize: false,
    });
    expect(planProcessing('pending', true)).toEqual({ validateAmount: false, tokenize: false });
  });
});

describe('amount validation (payment_transaction.py:1043-1115)', () => {
  const base = {
    operation: 'online_direct' as const,
    amount: 100,
    currencyName: 'EUR',
    currencyDecimalPlaces: 2,
    currencyRounding: 0.01,
  };

  test('validation transactions are skipped', () => {
    expect(validateAmount({ ...base, operation: 'validation', amountData: { amount: 1 } })).toEqual(
      { status: 'skipped', reason: 'validation-operation' },
    );
  });

  test('null amount data opts out of the check', () => {
    expect(validateAmount({ ...base, amountData: null })).toEqual({
      status: 'skipped',
      reason: 'no-amount-data',
    });
  });

  test('a missing amount or currency is an error', () => {
    expect(validateAmount({ ...base, amountData: {} })).toEqual({
      status: 'error',
      message: 'The amount or currency is missing from the payment data.',
    });
    expect(
      validateAmount({ ...base, amountData: { amount: 0, currencyCode: 'EUR' } }),
    ).toMatchObject({ status: 'error' });
    expect(validateAmount({ ...base, amountData: { amount: 100 } })).toMatchObject({
      status: 'error',
    });
  });

  test('a matching amount and currency pass', () => {
    expect(validateAmount({ ...base, amountData: { amount: 100, currencyCode: 'EUR' } })).toEqual({
      status: 'ok',
    });
  });

  test('a different amount is an error', () => {
    expect(validateAmount({ ...base, amountData: { amount: 90, currencyCode: 'EUR' } })).toEqual({
      status: 'error',
      message: "The amount from the payment data doesn't match the one from the transaction.",
    });
  });

  test('a different currency is an error', () => {
    expect(validateAmount({ ...base, amountData: { amount: 100, currencyCode: 'USD' } })).toEqual({
      status: 'error',
      message: "The currency from the payment data doesn't match the one from the transaction.",
    });
  });

  test('refund amounts are negated before comparing', () => {
    expect(
      validateAmount({
        ...base,
        operation: 'refund',
        amount: -100,
        amountData: { amount: 100, currencyCode: 'EUR' },
      }),
    ).toEqual({ status: 'ok' });
    expect(
      validateAmount({
        ...base,
        operation: 'refund',
        amount: 100,
        amountData: { amount: 100, currencyCode: 'EUR' },
      }),
    ).toMatchObject({ status: 'error' });
  });

  test('the ISO minor unit wins over the currency rounding', () => {
    expect(
      validateAmount({
        ...base,
        amount: 123.452,
        currencyRounding: 0.001,
        amountData: { amount: 123.45, currencyCode: 'EUR' },
      }),
    ).toEqual({ status: 'ok' });
  });

  test('the provider can force its own precision', () => {
    expect(
      validateAmount({
        ...base,
        amount: 1.234,
        amountData: { amount: 1.234, currencyCode: 'EUR', precisionDigits: 3 },
      }),
    ).toEqual({ status: 'ok' });
  });
});
