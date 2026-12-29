import { describe, expect, test } from 'bun:test';

import {
  buildVivaComMismatchNotification,
  buildVivaComRedirectLink,
  decideVivaComCallbackOutcome,
  findVivaComMismatch,
  getVivaComBearerAuthHeader,
  hasValidVivaComTransaction,
  verifyVivaComTransactions,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_viva_com/ (pinned ref 67611077d3ee).

describe('verifyVivaComTransactions (pos_payment.py:14-77)', () => {
  const compare = (captured: number, expected: number) =>
    captured > expected ? 1 : captured < expected ? -1 : 0;

  test('no transaction id yields no results', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: null,
        transactions: [{ StatusId: 'F', Amount: 10, CurrencyCode: 978 }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([]);
  });

  test('non-final transactions are reported as not final', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'A' }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'not final' }]);
  });

  test('a finalized matching transaction is valid', () => {
    const statuses = verifyVivaComTransactions({
      transactionId: 'tx-1',
      transactions: [{ StatusId: 'F', MerchantTrns: 's1/99', Amount: 10, CurrencyCode: 978 }],
      expectedSessionId: 's1',
      expectedAmount: 10,
      expectedCurrencyIsoNumeric: '978',
      compareAmounts: compare,
    });
    expect(statuses).toEqual([{ status: 'valid' }]);
    expect(hasValidVivaComTransaction(statuses)).toBe(true);
    expect(findVivaComMismatch(statuses)).toBeNull();
  });

  test('a terminal tip is accepted when the captured amount is larger', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'F', MerchantTrns: 's1/99', Amount: 12, CurrencyCode: 978 }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'valid' }]);
  });

  test('session mismatch is reported without leaking amount/currency', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'F', MerchantTrns: 'other/99', Amount: 10, CurrencyCode: 978 }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'mismatch', currency: null, amount: null }]);
  });

  test('refunds accept a missing transaction session id for negative payments', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'F', MerchantTrns: '/99', Amount: -10, CurrencyCode: 978 }],
        expectedSessionId: 's1',
        expectedAmount: -10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'valid' }]);
  });

  test('currency mismatch is reported with the captured currency', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'F', MerchantTrns: 's1/99', Amount: 10, CurrencyCode: 840 }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'mismatch', currency: 840, amount: null }]);
  });

  test('amount mismatch is reported with the captured amount', () => {
    expect(
      verifyVivaComTransactions({
        transactionId: 'tx-1',
        transactions: [{ StatusId: 'F', MerchantTrns: 's1/99', Amount: 9, CurrencyCode: 978 }],
        expectedSessionId: 's1',
        expectedAmount: 10,
        expectedCurrencyIsoNumeric: 978,
        compareAmounts: compare,
      }),
    ).toEqual([{ status: 'mismatch', currency: null, amount: 9 }]);
  });
});

describe('mismatch notification and callback outcome (pos_payment_method.py, controllers/main.py)', () => {
  test('currency mismatch notification prefers the resolved currency name', () => {
    expect(
      buildVivaComMismatchNotification({
        mismatch: { status: 'mismatch', currency: 840, amount: null },
        askedCurrencyName: 'Euro',
        paidCurrencyName: 'US Dollar',
        askedAmount: 10,
      }),
    ).toEqual({ currency_ask: 'Euro', currency_paid: 'US Dollar' });
  });

  test('amount mismatch notification carries asked and paid amounts', () => {
    expect(
      buildVivaComMismatchNotification({
        mismatch: { status: 'mismatch', currency: null, amount: 9 },
        askedCurrencyName: 'Euro',
        paidCurrencyName: null,
        askedAmount: 10,
      }),
    ).toEqual({ amount_ask: 10, amount_paid: 9 });
  });

  test('callback returns valid when any transaction is valid', () => {
    expect(
      decideVivaComCallbackOutcome({
        result: 'success',
        statuses: [{ status: 'not final' }, { status: 'valid' }],
        askedCurrencyName: 'Euro',
        paidCurrencyName: null,
        askedAmount: 10,
      }),
    ).toEqual({ kind: 'valid' });
  });

  test('callback returns mismatch when no valid transaction exists', () => {
    expect(
      decideVivaComCallbackOutcome({
        result: 'success',
        statuses: [{ status: 'mismatch', currency: 840, amount: null }],
        askedCurrencyName: 'Euro',
        paidCurrencyName: 'US Dollar',
        askedAmount: 10,
      }),
    ).toEqual({
      kind: 'mismatch',
      notification: { currency_ask: 'Euro', currency_paid: 'US Dollar' },
    });
  });

  test('callback marks an unverifiable success for backend polling', () => {
    expect(
      decideVivaComCallbackOutcome({
        result: 'success',
        statuses: [{ status: 'not final' }],
        askedCurrencyName: 'Euro',
        paidCurrencyName: null,
        askedAmount: 10,
      }),
    ).toEqual({ kind: 'unverified-success' });
  });

  test('callback reports non-success without a verified transaction as error', () => {
    expect(
      decideVivaComCallbackOutcome({
        result: 'error',
        statuses: [],
        askedCurrencyName: 'Euro',
        paidCurrencyName: null,
        askedAmount: 10,
      }),
    ).toEqual({ kind: 'error' });
  });
});

describe('redirect and auth helpers (controllers/main.py, pos_payment_method.py)', () => {
  test('redirect link wraps the original URL for the Odoo mobile app', () => {
    expect(buildVivaComRedirectLink('https://shop.example.com', '/pos/ui/1/payment/uuid')).toBe(
      'https://redirect-url.email/?link=https%3A%2F%2Fshop.example.com%2Fpos%2Fui%2F1%2Fpayment%2Fuuid',
    );
  });

  test('bearer header uses the access token', () => {
    expect(getVivaComBearerAuthHeader('tok')).toBe('Bearer tok');
  });
});
