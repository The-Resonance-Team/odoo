import { describe, expect, test } from 'bun:test';

import {
  applyAuthorizeResponse,
  authorizeTransactionOperation,
  planAuthorizeTransaction,
  planCapture,
  planRefund,
  planVoid,
  refundPaymentData,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_authorize/models/authorize_request.py
// and payment_transaction.py

function transaction(overrides: Record<string, unknown> = {}) {
  return {
    amount: 10,
    reference: 'INV/2024/0001',
    partnerName: 'Jane Doe',
    partnerEmail: 'jane@example.com',
    partnerAddress: '1 Main St',
    partnerCity: 'Springfield',
    partnerStateName: 'IL',
    partnerZip: '62701',
    partnerCountryName: 'United States',
    partnerIsCompany: false,
    customerIpAddress: '10.0.0.1',
    ...overrides,
  };
}

const opaqueData = { dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'abc' };

function authenticate(overrides: Record<string, unknown> = {}) {
  return planAuthorizeTransaction({
    operation: 'authorize',
    transaction: transaction(),
    opaqueData,
    ...overrides,
  });
}

describe('applyAuthorizeResponse', () => {
  test('an error becomes the auth error response', () => {
    expect(
      applyAuthorizeResponse(authenticate(), {
        messages: { resultCode: 'Error', message: [{ code: 'E1', text: 'Nope' }] },
      }),
    ).toEqual({ x_response_code: '3', x_response_reason_text: 'Nope' });
  });

  test('a capture response appends the transaction errors', () => {
    const plan = authenticate({ operation: 'authAndCapture' });
    const response = applyAuthorizeResponse(plan, {
      transactionResponse: {
        responseCode: '1',
        transId: '601',
        errors: [{ errorText: 'Card declined' }, { errorText: 'Bad zip' }],
      },
    });
    expect(response.x_response_code).toBe('1');
    expect(response.x_response_reason_text).toBe('Card declined\nBad zip');
  });

  test('an authorize-only response keeps the API reason text', () => {
    const response = applyAuthorizeResponse(authenticate(), {
      transactionResponse: { responseCode: '2', errors: [{ errorText: 'Declined' }] },
    });
    expect(response.x_response_reason_text).toBeUndefined();
  });
});

describe('authorizeTransactionOperation', () => {
  test('manual capture or a validation transaction authorizes only', () => {
    expect(authorizeTransactionOperation(true, 'online')).toBe('authorize');
    expect(authorizeTransactionOperation(false, 'validation')).toBe('authorize');
  });

  test('everything else authorizes and captures', () => {
    expect(authorizeTransactionOperation(false, 'online')).toBe('authAndCapture');
    expect(authorizeTransactionOperation(false, 'refund')).toBe('authAndCapture');
  });
});

describe('capture, void and refund request plans', () => {
  test('capture is a prior-auth capture for the amount', () => {
    expect(planCapture('601', 12.34)).toEqual({
      call: {
        operation: 'createTransactionRequest',
        data: {
          transactionRequest: {
            transactionType: 'priorAuthCaptureTransaction',
            amount: '12.34',
            refTransId: '601',
          },
        },
      },
      responseOperation: 'prior_auth_capture',
      appendTransactionErrors: false,
    });
  });

  test('void references the transaction without an amount', () => {
    expect(planVoid('601')).toEqual({
      call: {
        operation: 'createTransactionRequest',
        data: { transactionRequest: { transactionType: 'voidTransaction', refTransId: '601' } },
      },
      responseOperation: 'void',
      appendTransactionErrors: false,
    });
  });

  test('refund rebuilds a bank payment from the details', () => {
    const payment = refundPaymentData({
      transaction: {
        payment: {
          bankAccount: {
            routingNumber: '121122676',
            accountNumber: '123456',
            nameOnAccount: 'Jane',
          },
        },
      },
    });
    expect(payment).toEqual({
      bankAccount: { routingNumber: '121122676', accountNumber: '123456', nameOnAccount: 'Jane' },
    });
  });

  test('refund rebuilds a card payment with a placeholder expiration', () => {
    expect(
      refundPaymentData({ transaction: { payment: { creditCard: { cardNumber: 'XXXX1111' } } } }),
    ).toEqual({ creditCard: { cardNumber: 'XXXX1111', expirationDate: 'XXXX' } });
  });

  test('the refund plan carries the payment data and the amount', () => {
    const plan = planRefund('601', 5, {
      transaction: { payment: { creditCard: { cardNumber: 'XXXX1111' } } },
    });
    expect(plan.responseOperation).toBe('refund');
    expect(plan.call.data).toEqual({
      transactionRequest: {
        transactionType: 'refundTransaction',
        amount: '5.0',
        payment: { creditCard: { cardNumber: 'XXXX1111', expirationDate: 'XXXX' } },
        refTransId: '601',
      },
    });
  });
});
