import { describe, expect, test } from 'bun:test';

import {
  buildChildTransactionValues,
  classifyReferenceSearch,
  resolveReferenceSearch,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_adyen/models/payment_transaction.py:203-310.
// Expectations follow test_adyen.py's search_by_reference tests.

const EUR = { name: 'EUR', decimalPlaces: 2 };

const authorisation = {
  eventCode: 'AUTHORISATION',
  merchantReference: 'Test Transaction',
  pspReference: '0123456789ABCDEF',
  originalReference: 'FEDCBA9876543210',
  amount: { currency: 'EUR', value: 111111 },
  success: 'true',
};

describe('classifyReferenceSearch', () => {
  test('a missing merchant reference is reported', () => {
    expect(classifyReferenceSearch({ eventCode: 'AUTHORISATION' })).toMatchObject({
      kind: 'missing-reference',
      reference: null,
    });
  });

  test('a missing event code falls back to authorisation', () => {
    expect(classifyReferenceSearch({ merchantReference: 'R' })).toMatchObject({
      kind: 'authorisation',
      eventCode: 'AUTHORISATION',
    });
  });

  test('authorisation, capture/cancellation and refund branches', () => {
    expect(classifyReferenceSearch(authorisation).kind).toBe('authorisation');
    expect(classifyReferenceSearch({ ...authorisation, eventCode: 'CAPTURE' }).kind).toBe('child');
    expect(classifyReferenceSearch({ ...authorisation, eventCode: 'CAPTURE_FAILED' }).kind).toBe(
      'child',
    );
    expect(classifyReferenceSearch({ ...authorisation, eventCode: 'CANCELLATION' }).kind).toBe(
      'child',
    );
    expect(classifyReferenceSearch({ ...authorisation, eventCode: 'REFUND' }).kind).toBe('refund');
  });

  test('any other event code is handled as a refund, as in the source', () => {
    expect(classifyReferenceSearch({ ...authorisation, eventCode: 'SOMETHING' }).kind).toBe(
      'refund',
    );
  });
});

describe('resolveReferenceSearch', () => {
  const refund = classifyReferenceSearch({ ...authorisation, eventCode: 'REFUND' });
  const capture = classifyReferenceSearch({ ...authorisation, eventCode: 'CAPTURE' });
  const cancellation = classifyReferenceSearch({
    ...authorisation,
    eventCode: 'CANCELLATION',
  });

  test('an existing refund transaction is reused', () => {
    expect(
      resolveReferenceSearch(
        refund,
        { transaction: { amount: -1111.11, reference: 'RefundTx' } },
        EUR,
      ),
    ).toEqual({ action: 'use-transaction' });
  });

  test('a missing refund is created from its source transaction', () => {
    expect(
      resolveReferenceSearch(
        refund,
        { sourceTransaction: { amount: 1111.11, reference: 'Source' } },
        EUR,
      ),
    ).toEqual({ action: 'create-child', isRefund: true });
  });

  test('a refund for an unknown source is ignored', () => {
    expect(resolveReferenceSearch(refund, {}, EUR)).toEqual({ action: 'ignore' });
  });

  test('an existing capture transaction with the same amount is reused', () => {
    expect(
      resolveReferenceSearch(
        capture,
        {
          transaction: { amount: 1111.11, reference: 'CaptureTx' },
          sourceTransaction: { amount: 1111.11, reference: 'Source' },
        },
        EUR,
      ),
    ).toEqual({ action: 'use-transaction' });
  });

  test('a missing capture creates a child transaction', () => {
    expect(
      resolveReferenceSearch(
        capture,
        { sourceTransaction: { amount: 1111.11, reference: 'Source' } },
        EUR,
      ),
    ).toEqual({ action: 'create-child', isRefund: false });
  });

  test('a capture for an unknown source is ignored', () => {
    expect(resolveReferenceSearch(capture, {}, EUR)).toEqual({ action: 'ignore' });
  });

  test('a mismatching capture amount flags the existing transaction', () => {
    const decision = resolveReferenceSearch(
      capture,
      {
        transaction: { amount: 1000, reference: 'CaptureTx' },
        sourceTransaction: { amount: 1111.11, reference: 'Source' },
      },
      EUR,
    );
    expect(decision.action).toBe('create-child');
    if (decision.action !== 'create-child') throw new Error('unreachable');
    expect(decision.isRefund).toBe(false);
    expect(decision.amountMismatch?.errorMessage).toContain('CaptureTx');
    expect(decision.amountMismatch?.errorMessage).toContain('different than the one requested');
  });

  test('an existing void transaction is reused', () => {
    expect(
      resolveReferenceSearch(
        cancellation,
        {
          transaction: { amount: 1111.11, reference: 'CancelTx' },
          sourceTransaction: { amount: 1111.11, reference: 'Source' },
        },
        EUR,
      ),
    ).toEqual({ action: 'use-transaction' });
  });

  test('a missing void creates a child transaction', () => {
    expect(
      resolveReferenceSearch(
        cancellation,
        { sourceTransaction: { amount: 1111.11, reference: 'Source' } },
        EUR,
      ),
    ).toEqual({ action: 'create-child', isRefund: false });
  });

  test('an authorisation without a transaction is ignored', () => {
    const authorisationClass = classifyReferenceSearch(authorisation);
    expect(resolveReferenceSearch(authorisationClass, {}, EUR)).toEqual({ action: 'ignore' });
    expect(
      resolveReferenceSearch(
        authorisationClass,
        { transaction: { amount: 10, reference: 'Tx' } },
        EUR,
      ),
    ).toEqual({ action: 'use-transaction' });
  });

  test('a child event without an amount value throws', () => {
    const noAmount = classifyReferenceSearch({
      ...authorisation,
      eventCode: 'CAPTURE',
      amount: undefined,
    });
    expect(() =>
      resolveReferenceSearch(noAmount, { sourceTransaction: { amount: 1, reference: 'S' } }, EUR),
    ).toThrow();
  });
});

describe('buildChildTransactionValues', () => {
  test('converts the notification amount', () => {
    expect(buildChildTransactionValues(authorisation, EUR)).toEqual({
      amount: 1111.11,
      isRefund: false,
      providerReference: '0123456789ABCDEF',
    });
  });

  test('can mark the child as a refund', () => {
    expect(buildChildTransactionValues(authorisation, EUR, true)?.isRefund).toBe(true);
  });

  test('missing psp reference or amount means no child', () => {
    expect(buildChildTransactionValues({ ...authorisation, pspReference: null }, EUR)).toBeNull();
    expect(buildChildTransactionValues({ ...authorisation, amount: {} }, EUR)).toBeNull();
  });
});
