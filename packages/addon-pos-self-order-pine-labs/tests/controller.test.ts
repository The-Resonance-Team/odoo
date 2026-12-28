import { describe, expect, test } from 'bun:test';

import {
  PINE_LABS_KIOSK_ROUTES,
  PINE_LABS_TXN_APPROVED,
  buildApprovedPineLabsPaymentValues,
  buildPineLabsCancelRequest,
  isDuplicatePineLabsPayment,
  isPineLabsKioskRequestAllowed,
  isPineLabsTxnApproved,
} from '../index';

describe('isPineLabsTxnApproved', () => {
  test('only TXN APPROVED is a success', () => {
    expect(isPineLabsTxnApproved({ status: PINE_LABS_TXN_APPROVED })).toBe(true);
    expect(isPineLabsTxnApproved({ status: 'TXN DECLINED' })).toBe(false);
    expect(isPineLabsTxnApproved({})).toBe(false);
    expect(isPineLabsTxnApproved(null)).toBe(false);
  });
});

describe('isPineLabsKioskRequestAllowed', () => {
  const base = {
    orderConfigId: 1,
    posConfigId: 1,
    orderAccessToken: 'tok',
    providedOrderToken: 'tok',
    paymentMethodExists: true,
    paymentMethodId: 5,
    configPaymentMethodIds: [5, 6],
  };

  test('accepts a matching order/config/token/method', () => {
    expect(isPineLabsKioskRequestAllowed(base)).toBe(true);
  });

  test('rejects wrong config', () => {
    expect(isPineLabsKioskRequestAllowed({ ...base, posConfigId: 2 })).toBe(false);
  });

  test('rejects token mismatch', () => {
    expect(isPineLabsKioskRequestAllowed({ ...base, providedOrderToken: 'other' })).toBe(false);
  });

  test('rejects missing payment method', () => {
    expect(isPineLabsKioskRequestAllowed({ ...base, paymentMethodExists: false })).toBe(false);
  });

  test('rejects a method not configured on the POS', () => {
    expect(isPineLabsKioskRequestAllowed({ ...base, configPaymentMethodIds: [6] })).toBe(false);
  });
});

describe('isDuplicatePineLabsPayment', () => {
  test('detects the same method + Plutus ref + transaction id', () => {
    const payments = [
      { paymentMethodId: 5, pineLabsPlutusTransactionRef: '9001', transactionId: 'LOG9001' },
    ];
    expect(
      isDuplicatePineLabsPayment(payments, {
        paymentMethodId: 5,
        plutusTransactionReferenceId: '9001',
        transactionId: 'LOG9001',
      }),
    ).toBe(true);
  });

  test('allows a different transaction id', () => {
    const payments = [
      { paymentMethodId: 5, pineLabsPlutusTransactionRef: '9001', transactionId: 'LOG9001' },
    ];
    expect(
      isDuplicatePineLabsPayment(payments, {
        paymentMethodId: 5,
        plutusTransactionReferenceId: '9001',
        transactionId: 'LOG9002',
      }),
    ).toBe(false);
  });
});

describe('buildApprovedPineLabsPaymentValues', () => {
  test('maps the approved status payload to pos.payment values', () => {
    expect(
      buildApprovedPineLabsPaymentValues({
        orderAmountTotal: 100,
        orderId: 42,
        paymentMethodId: 5,
        transactionNumber: '1/uuid/5/INR/100',
        statusResponse: {
          status: PINE_LABS_TXN_APPROVED,
          plutusTransactionReferenceID: 9001,
          data: {
            'Card Holder Name': 'CARDHOLDER',
            TransactionLogId: 'LOG9001',
            ApprovalCode: 'APPROVAL',
            'Card Type': 'VISA',
            'Acquirer Name': 'BANK',
            'Card Number': '************1234',
            PaymentMode: 'CARD',
          },
        },
      }),
    ).toEqual({
      amount: 100,
      payment_method_id: 5,
      cardholder_name: 'CARDHOLDER',
      transaction_id: 'LOG9001',
      payment_status: 'done',
      pos_order_id: 42,
      payment_method_authcode: 'APPROVAL',
      card_brand: 'VISA',
      payment_method_issuer_bank: 'BANK',
      card_no: '1234',
      payment_method_payment_mode: 'CARD',
      payment_ref_no: '1/uuid/5/INR/100',
      pine_labs_plutus_transaction_ref: 9001,
    });
  });

  test('keeps card_no undefined when no card number is present', () => {
    const values = buildApprovedPineLabsPaymentValues({
      orderAmountTotal: 1,
      orderId: 1,
      paymentMethodId: 1,
      transactionNumber: 't',
      statusResponse: { status: PINE_LABS_TXN_APPROVED, data: {} },
    });
    expect(values.card_no).toBeUndefined();
  });
});

describe('buildPineLabsCancelRequest', () => {
  test('builds the kiosk cancel payload in paisa', () => {
    expect(
      buildPineLabsCancelRequest({
        amountTotal: 100,
        plutusTransactionReferenceId: 9001,
        orderAccessToken: 'tok',
      }),
    ).toEqual({
      plutusTransactionReferenceID: 9001,
      amount: 10000,
      order_token: 'tok',
    });
  });
});

describe('routes', () => {
  test('exposes the kiosk route names', () => {
    expect(PINE_LABS_KIOSK_ROUTES.fetchPaymentStatus).toBe(
      '/pos-self-order/pine-labs-fetch-payment-status/',
    );
    expect(PINE_LABS_KIOSK_ROUTES.cancelTransaction).toBe(
      '/pos-self-order/pine-labs-cancel-transaction/',
    );
  });
});
