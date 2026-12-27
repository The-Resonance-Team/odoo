import { describe, expect, test } from 'bun:test';

import {
  VIVA_COM_PROVIDER,
  VIVA_COM_REQUIRED_CREDENTIALS,
  VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT,
  buildVivaComMismatchNotification,
  buildVivaComRedirectLink,
  computeVivaComWebhookEndpoint,
  decideVivaComCallbackOutcome,
  findVivaComMismatch,
  getVivaComApiEndpoint,
  getVivaComBearerAuthHeader,
  getVivaComBearerTokenEndpoint,
  getVivaComEndpoints,
  getVivaComTransactionEndpoint,
  hasVivaComCredentials,
  hasValidVivaComTransaction,
  parseMerchantTrns,
  verifyVivaComTransactions,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_viva_com/ (pinned ref 67611077d3ee).

describe('constants and endpoints (pos_payment_method.py:35-49)', () => {
  test('provider and required credentials match the addon', () => {
    expect(VIVA_COM_PROVIDER).toBe('viva_com');
    expect(VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT).toBe(1796);
    expect(VIVA_COM_REQUIRED_CREDENTIALS).toEqual([
      'viva_com_merchant_id',
      'viva_com_api_key',
      'viva_com_client_id',
      'viva_com_client_secret',
      'viva_com_terminal_id',
    ]);
  });

  test('test mode selects demo endpoints', () => {
    expect(getVivaComEndpoints(true)).toEqual({
      account: 'https://demo-accounts.vivapayments.com',
      api: 'https://demo-api.vivapayments.com',
      webhook: 'https://demo.vivapayments.com',
    });
  });

  test('production mode selects live endpoints', () => {
    expect(getVivaComEndpoints(false)).toEqual({
      account: 'https://accounts.vivapayments.com',
      api: 'https://api.vivapayments.com',
      webhook: 'https://www.vivapayments.com',
    });
  });

  test('endpoint builders use the mode-specific base URL', () => {
    expect(getVivaComBearerTokenEndpoint(true)).toBe(
      'https://demo-accounts.vivapayments.com/connect/token',
    );
    expect(getVivaComApiEndpoint(false, 'transactions:sale')).toBe(
      'https://api.vivapayments.com/ecr/v1/transactions:sale',
    );
    expect(getVivaComTransactionEndpoint(true, 'tx-1')).toBe(
      'https://demo.vivapayments.com/api/transactions/tx-1',
    );
  });
});

describe('webhook endpoint and credentials (pos_payment_method.py:51-57,283-297)', () => {
  test('webhook endpoint includes company id and verification key', () => {
    expect(
      computeVivaComWebhookEndpoint({
        webBaseUrl: 'https://shop.example.com',
        companyId: 7,
        verificationKey: 'abc123',
      }),
    ).toBe('https://shop.example.com/pos_viva_com/notification?company_id=7&token=abc123');
  });

  test('missing verification key is rendered as an empty token', () => {
    expect(
      computeVivaComWebhookEndpoint({
        webBaseUrl: 'https://shop.example.com',
        companyId: 7,
        verificationKey: null,
      }),
    ).toBe('https://shop.example.com/pos_viva_com/notification?company_id=7&token=');
  });

  test('credential check requires all Viva.com fields', () => {
    expect(
      hasVivaComCredentials({
        viva_com_merchant_id: 'm',
        viva_com_api_key: 'k',
        viva_com_client_id: 'id',
        viva_com_client_secret: 'secret',
        viva_com_terminal_id: 'tid',
      }),
    ).toBe(true);
    expect(
      hasVivaComCredentials({
        viva_com_merchant_id: 'm',
        viva_com_api_key: 'k',
        viva_com_client_id: 'id',
        viva_com_client_secret: '',
        viva_com_terminal_id: 'tid',
      }),
    ).toBe(false);
  });
});

describe('MerchantTrns parsing (pos_payment_method.py:149-156, pos_payment.py:29-31)', () => {
  test('splits session and pos session ids', () => {
    expect(parseMerchantTrns('session-1/42')).toEqual({
      sessionId: 'session-1',
      posSessionId: '42',
    });
  });

  test('keeps a session id when no pos session suffix exists', () => {
    expect(parseMerchantTrns('session-1')).toEqual({ sessionId: 'session-1', posSessionId: null });
    expect(parseMerchantTrns('')).toBeNull();
    expect(parseMerchantTrns(null)).toBeNull();
  });
});

describe('verifyVivaComTransactions (pos_payment.py:14-77)', () => {
  const compare = (captured: number, expected: number) => (captured > expected ? 1 : captured < expected ? -1 : 0);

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
