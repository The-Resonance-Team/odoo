import { describe, expect, test } from 'bun:test';

import {
  PINE_LABS_HMAC_SCOPE,
  PINE_LABS_PAISA_FACTOR,
  buildKioskPaymentRequest,
  buildPineLabsHmacMessage,
  buildPineLabsSignaturePayload,
  buildPineLabsTransactionNumber,
  constantTimeEqual,
  enrichKioskPaymentResponse,
  isPineLabsSignatureValid,
  signPineLabsHmacSha256,
  toPaisa,
} from '../index';

const SECRET = 'test-db-secret';
const TX_NUMBER = '7/order-uuid/3/INR/100';
const PLUTUS_REF = '9001';

describe('buildPineLabsTransactionNumber', () => {
  test('binds config, order uuid, method, currency and amount', () => {
    expect(
      buildPineLabsTransactionNumber({
        configId: 7,
        orderUuid: 'order-uuid',
        paymentMethodId: 3,
        currencyName: 'INR',
        amountTotal: 100,
      }),
    ).toBe('7/order-uuid/3/INR/100');
  });
});

describe('buildPineLabsSignaturePayload', () => {
  test('binds the Plutus reference to the transaction number', () => {
    expect(buildPineLabsSignaturePayload(PLUTUS_REF, TX_NUMBER)).toBe(
      '9001/7/order-uuid/3/INR/100',
    );
  });
});

describe('buildPineLabsHmacMessage', () => {
  test('matches Odoo hmac repr((scope, message)) shape', () => {
    expect(buildPineLabsHmacMessage(PINE_LABS_HMAC_SCOPE, 'ref/txn')).toBe(
      "('pos_self_order_pine_labs', 'ref/txn')",
    );
  });

  test('escapes backslashes and single quotes like Python repr', () => {
    expect(buildPineLabsHmacMessage("scope'\\x", "msg'y")).toBe("('scope\\'\\\\x', 'msg\\'y')");
  });
});

describe('signPineLabsHmacSha256 / isPineLabsSignatureValid', () => {
  test('a matching transaction validates (test_matching_transaction_succeeds)', () => {
    const signature = signPineLabsHmacSha256(
      SECRET,
      PINE_LABS_HMAC_SCOPE,
      buildPineLabsSignaturePayload(PLUTUS_REF, TX_NUMBER),
    );
    expect(
      isPineLabsSignatureValid({
        secret: SECRET,
        plutusTransactionReferenceId: PLUTUS_REF,
        transactionNumber: TX_NUMBER,
        providedSignature: signature,
      }),
    ).toBe(true);
  });

  test('replay on another order is rejected (test_replay_on_another_order_is_rejected)', () => {
    const cheapOrderTx = buildPineLabsTransactionNumber({
      configId: 1,
      orderUuid: 'cheap',
      paymentMethodId: 3,
      currencyName: 'INR',
      amountTotal: 1,
    });
    const expensiveOrderTx = buildPineLabsTransactionNumber({
      configId: 1,
      orderUuid: 'expensive',
      paymentMethodId: 3,
      currencyName: 'INR',
      amountTotal: 5000,
    });
    const signature = signPineLabsHmacSha256(
      SECRET,
      PINE_LABS_HMAC_SCOPE,
      buildPineLabsSignaturePayload(PLUTUS_REF, cheapOrderTx),
    );
    expect(
      isPineLabsSignatureValid({
        secret: SECRET,
        plutusTransactionReferenceId: PLUTUS_REF,
        transactionNumber: expensiveOrderTx,
        providedSignature: signature,
      }),
    ).toBe(false);
  });

  test('replay after amount change is rejected (test_replay_after_amount_change_is_rejected)', () => {
    const originalTx = buildPineLabsTransactionNumber({
      configId: 1,
      orderUuid: 'order',
      paymentMethodId: 3,
      currencyName: 'INR',
      amountTotal: 1,
    });
    const changedTx = buildPineLabsTransactionNumber({
      configId: 1,
      orderUuid: 'order',
      paymentMethodId: 3,
      currencyName: 'INR',
      amountTotal: 5000,
    });
    const signature = signPineLabsHmacSha256(
      SECRET,
      PINE_LABS_HMAC_SCOPE,
      buildPineLabsSignaturePayload(PLUTUS_REF, originalTx),
    );
    expect(
      isPineLabsSignatureValid({
        secret: SECRET,
        plutusTransactionReferenceId: PLUTUS_REF,
        transactionNumber: changedTx,
        providedSignature: signature,
      }),
    ).toBe(false);
  });

  test('missing or forged signature is rejected (test_missing_or_forged_signature_is_rejected)', () => {
    for (const providedSignature of [undefined, null, '', 'forged']) {
      expect(
        isPineLabsSignatureValid({
          secret: SECRET,
          plutusTransactionReferenceId: PLUTUS_REF,
          transactionNumber: TX_NUMBER,
          providedSignature,
        }),
      ).toBe(false);
    }
  });

  test('missing Plutus reference is rejected', () => {
    const signature = signPineLabsHmacSha256(
      SECRET,
      PINE_LABS_HMAC_SCOPE,
      buildPineLabsSignaturePayload('', TX_NUMBER),
    );
    expect(
      isPineLabsSignatureValid({
        secret: SECRET,
        plutusTransactionReferenceId: '',
        transactionNumber: TX_NUMBER,
        providedSignature: signature,
      }),
    ).toBe(false);
  });
});

describe('constantTimeEqual', () => {
  test('matches equal strings and rejects different ones', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'ab')).toBe(false);
  });
});

describe('paisa conversion and kiosk payment request', () => {
  test('converts INR amount to paisa', () => {
    expect(toPaisa(100)).toBe(10000);
    expect(PINE_LABS_PAISA_FACTOR).toBe(100);
  });

  test('builds the kiosk request payload Odoo sends to Pine Labs', () => {
    expect(buildKioskPaymentRequest({ amountTotal: 100, transactionNumber: TX_NUMBER })).toEqual({
      amount: 10000,
      transactionNumber: TX_NUMBER,
      sequenceNumber: '1',
    });
  });
});

describe('enrichKioskPaymentResponse', () => {
  test('adds payment_ref_no and signature when Plutus ref exists', () => {
    const enriched = enrichKioskPaymentResponse(
      { ResponseCode: 0, plutusTransactionReferenceID: 9001 },
      { transactionNumber: TX_NUMBER, secret: SECRET },
    );
    expect(enriched.payment_ref_no).toBe(TX_NUMBER);
    expect(enriched.pine_labs_signature).toBe(
      signPineLabsHmacSha256(
        SECRET,
        PINE_LABS_HMAC_SCOPE,
        buildPineLabsSignaturePayload('9001', TX_NUMBER),
      ),
    );
    expect(enriched['ResponseCode']).toBe(0);
  });

  test('omits signature when there is no Plutus reference', () => {
    const enriched = enrichKioskPaymentResponse(
      { ResponseCode: 1, ResponseMessage: 'FAILED' },
      { transactionNumber: TX_NUMBER, secret: SECRET },
    );
    expect(enriched.payment_ref_no).toBe(TX_NUMBER);
    expect('pine_labs_signature' in enriched).toBe(false);
  });
});
