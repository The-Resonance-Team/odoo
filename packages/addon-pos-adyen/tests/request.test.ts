import { describe, expect, test } from 'bun:test';

import {
  UNPREDICTABLE_ADYEN_DATA,
  appendHmacMetadata,
  buildCapturePayload,
  classifyProxyAdyenRequest,
  getAdditionalDataFromUnparsed,
  getExpectedCaptureData,
  getHmacMessage,
  isAllowedProxyAdyenRequest,
  isValidAcquirerData,
  isValidAdyenRequestData,
  parseAcquirerData,
  requestKindNeedsHmacMetadata,
  shouldClearLatestAdyenResponse,
  stripHmacFromAdditionalResponse,
} from '../index';

describe('pos_adyen request validation', () => {
  test('validates exact-shape dicts with unpredictable sentinels', () => {
    expect(
      isValidAdyenRequestData(
        { a: 1, b: { c: 'x' } },
        { a: UNPREDICTABLE_ADYEN_DATA, b: { c: 'x' } },
      ),
    ).toBe(true);
    expect(
      isValidAdyenRequestData(
        { a: 1, b: { c: 'y' } },
        { a: UNPREDICTABLE_ADYEN_DATA, b: { c: 'x' } },
      ),
    ).toBe(false);
    expect(isValidAdyenRequestData({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(isValidAdyenRequestData({ a: 1, b: 2 }, { a: 1 })).toBe(false);
    expect(isValidAdyenRequestData([], { a: 1 })).toBe(false);
  });

  test('builds capture payload with minor-unit amount (int truncation)', () => {
    expect(
      buildCapturePayload({
        transactionId: 'TX123',
        amount: 1.98,
        decimalPlaces: 2,
        currencyName: 'USD',
        merchantAccount: 'MyMerchant',
      }),
    ).toEqual({
      originalReference: 'TX123',
      modificationAmount: { value: 198, currency: 'USD' },
      merchantAccount: 'MyMerchant',
    });
  });

  test('hmac message tuple and metadata handling', () => {
    expect(getHmacMessage('Sale 1', 'svc1', 'P400Plus-123', 'uuid--1')).toEqual([
      'Sale 1',
      'svc1',
      'P400Plus-123',
      'uuid--1',
    ]);
    expect(appendHmacMetadata(undefined, 'abc')).toBe('metadata.pos_hmac=abc');
    expect(appendHmacMetadata('tenderOption=AskGratuity', 'abc')).toBe(
      'tenderOption=AskGratuity&metadata.pos_hmac=abc',
    );

    const raw = 'foo=bar&metadata.pos_hmac=abc&baz=1';
    expect(getAdditionalDataFromUnparsed(raw, 'metadata.pos_hmac')).toBe('abc');
    expect(getAdditionalDataFromUnparsed(raw, 'foo')).toBe('bar');
    expect(getAdditionalDataFromUnparsed(raw, 'missing')).toBeNull();
    expect(stripHmacFromAdditionalResponse(raw, 'abc')).toBe('foo=bar&baz=1');
    expect(stripHmacFromAdditionalResponse('metadata.pos_hmac=abc', 'abc')).toBe('');
  });

  test('validates acquirer data like Odoo whitelist', () => {
    expect(
      isValidAcquirerData(parseAcquirerData('tenderOption=AskGratuity&authorisationType=PreAuth')),
    ).toBe(true);
    expect(isValidAcquirerData(parseAcquirerData('authorisationType=PreAuth'))).toBe(true);
    expect(
      isValidAcquirerData(parseAcquirerData('tenderOption=Bad&authorisationType=PreAuth')),
    ).toBe(false);
    expect(isValidAcquirerData(parseAcquirerData('unknown=x'))).toBe(false);
    // duplicate key -> two values, rejected
    expect(isValidAcquirerData({ authorisationType: ['PreAuth', 'PreAuth'] })).toBe(false);
  });

  test('classifies allowed proxy requests', () => {
    const poi = 'P400Plus-123';
    const merchant = 'MyMerchant';

    const cancel = {
      SaleToPOIRequest: {
        MessageHeader: {
          ProtocolVersion: '3.0',
          MessageClass: 'Service',
          MessageType: 'Request',
          MessageCategory: 'Abort',
          SaleID: 'S1',
          ServiceID: '2',
          POIID: poi,
        },
        AbortRequest: {
          AbortReason: 'MerchantAbort',
          MessageReference: { MessageCategory: 'Payment', SaleID: 'S1', ServiceID: '1' },
        },
      },
    };
    expect(
      classifyProxyAdyenRequest({
        data: cancel,
        operation: 'terminal_request',
        adyenTerminalIdentifier: poi,
      }),
    ).toBe('cancel');
    expect(requestKindNeedsHmacMetadata('cancel')).toBe(false);

    const status = {
      SaleToPOIRequest: {
        MessageHeader: {
          ProtocolVersion: '3.0',
          MessageClass: 'Service',
          MessageType: 'Request',
          MessageCategory: 'TransactionStatus',
          SaleID: 'S1',
          ServiceID: '2',
          POIID: poi,
        },
        TransactionStatusRequest: {
          ReceiptReprintFlag: true,
          DocumentQualifier: ['CustomerReceipt', 'CashierReceipt'],
          MessageReference: { SaleID: 'S1', ServiceID: '1', MessageCategory: 'Payment' },
        },
      },
    };
    expect(
      classifyProxyAdyenRequest({
        data: status,
        operation: 'payment_status',
        adyenTerminalIdentifier: poi,
      }),
    ).toBe('payment_status');

    const capture = {
      originalReference: 'R1',
      modificationAmount: { value: 100, currency: 'USD' },
      merchantAccount: merchant,
    };
    expect(
      classifyProxyAdyenRequest({
        data: capture,
        operation: 'capture',
        adyenTerminalIdentifier: poi,
        adyenMerchantAccount: merchant,
      }),
    ).toBe('capture');
    expect(isValidAdyenRequestData(capture, getExpectedCaptureData(merchant))).toBe(true);

    const payment = {
      SaleToPOIRequest: {
        MessageHeader: {
          ProtocolVersion: '3.0',
          MessageClass: 'Service',
          MessageType: 'Request',
          MessageCategory: 'Payment',
          SaleID: 'S1',
          ServiceID: '2',
          POIID: poi,
        },
        PaymentRequest: {
          SaleData: {
            SaleTransactionID: { TransactionID: 'u--1', TimeStamp: 'now' },
            SaleToAcquirerData: 'tenderOption=AskGratuity&authorisationType=PreAuth',
          },
          PaymentTransaction: { AmountsReq: { Currency: 'USD', RequestedAmount: 10 } },
        },
      },
    };
    expect(
      classifyProxyAdyenRequest({
        data: payment,
        operation: 'terminal_request',
        adyenTerminalIdentifier: poi,
      }),
    ).toBe('payment_with_acquirer_data');
    expect(requestKindNeedsHmacMetadata('payment_with_acquirer_data')).toBe(true);

    const badPayment = structuredClone(payment) as any;
    badPayment.SaleToPOIRequest.PaymentRequest.SaleData.SaleToAcquirerData = 'tenderOption=Bad';
    expect(
      classifyProxyAdyenRequest({
        data: badPayment,
        operation: 'terminal_request',
        adyenTerminalIdentifier: poi,
      }),
    ).toBeNull();
  });

  test('clears latest response only for payment requests', () => {
    expect(
      shouldClearLatestAdyenResponse({
        SaleToPOIRequest: { MessageHeader: { MessageCategory: 'Payment' }, PaymentRequest: {} },
      }),
    ).toBe(true);
    expect(
      shouldClearLatestAdyenResponse({
        SaleToPOIRequest: { MessageHeader: { MessageCategory: 'Payment' } },
      }),
    ).toBe(false);
    expect(
      shouldClearLatestAdyenResponse({
        SaleToPOIRequest: { MessageHeader: { MessageCategory: 'Reversal' }, PaymentRequest: {} },
      }),
    ).toBe(false);
  });

  test('rejects missing data', () => {
    expect(isAllowedProxyAdyenRequest({ data: null, adyenTerminalIdentifier: 'T1' })).toBe(false);
  });
});
