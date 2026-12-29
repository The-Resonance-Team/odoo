import { describe, expect, test } from 'bun:test';

import {
  buildCancelRequestData,
  buildPaymentRequestData,
  buildPaymentStatusRequestData,
  buildReversalRequestData,
  buildSaleToAcquirerData,
  canMatchAdyenPaymentLine,
  checkAdyenAskCustomerForTip,
  computePosAdyenAskCustomerForTip,
  getAdyenSaleId,
  isPaymentSuccessful,
  nextServiceIdFromRandom,
  paymentResponseField,
  selectAdyenPaymentsToCapture,
} from '../index';

describe('pos_adyen config/order/frontend decisions', () => {
  test('tip config constraint requires tip product and iface_tipproduct', () => {
    expect(
      checkAdyenAskCustomerForTip({
        adyenAskCustomerForTip: false,
        ifaceTipProduct: false,
        tipProductId: null,
      }),
    ).toBe(true);
    expect(
      checkAdyenAskCustomerForTip({
        adyenAskCustomerForTip: true,
        ifaceTipProduct: true,
        tipProductId: 1,
      }),
    ).toBe(true);
    expect(
      checkAdyenAskCustomerForTip({
        adyenAskCustomerForTip: true,
        ifaceTipProduct: false,
        tipProductId: 1,
      }),
    ).toBe(false);
    expect(
      checkAdyenAskCustomerForTip({
        adyenAskCustomerForTip: true,
        ifaceTipProduct: true,
        tipProductId: null,
      }),
    ).toBe(false);
  });

  test('settings compute mirrors config only when iface_tipproduct is on', () => {
    expect(
      computePosAdyenAskCustomerForTip({
        posIfaceTipProduct: true,
        posConfigAdyenAskCustomerForTip: true,
      }),
    ).toBe(true);
    expect(
      computePosAdyenAskCustomerForTip({
        posIfaceTipProduct: false,
        posConfigAdyenAskCustomerForTip: true,
      }),
    ).toBe(false);
  });

  test('builds sale id like JS', () => {
    expect(getAdyenSaleId({ name: 'Shop', id: 3 })).toBe('Shop (ID: 3)');
  });

  test('selects adyen payments to capture only when tip-after-payment is off', () => {
    const lines = [
      { id: 1, paymentProvider: 'adyen' },
      { id: 2, paymentProvider: 'stripe' },
      { id: 3, paymentProvider: 'adyen' },
    ];
    expect(selectAdyenPaymentsToCapture({ setTipAfterPayment: true, paymentLines: lines })).toEqual(
      [],
    );
    expect(
      selectAdyenPaymentsToCapture({ setTipAfterPayment: false, paymentLines: lines }),
    ).toEqual([lines[0], lines[2]]);
  });

  test('builds sale-to-acquirer-data with optional gratuity', () => {
    expect(buildSaleToAcquirerData({ askCustomerForTip: false })).toBe('authorisationType=PreAuth');
    expect(buildSaleToAcquirerData({ askCustomerForTip: true })).toBe(
      'tenderOption=AskGratuity&authorisationType=PreAuth',
    );
  });

  test('builds payment request data', () => {
    const data = buildPaymentRequestData({
      saleId: 'Shop (ID: 1)',
      serviceId: '123',
      poiid: 'P400Plus-1',
      orderUuid: 'uuid1',
      sessionId: 7,
      timestamp: '2026-01-01T00:00:00+00:00',
      currencyName: 'USD',
      amount: 1.98,
      askCustomerForTip: false,
    }) as any;
    expect(data.SaleToPOIRequest.MessageHeader.MessageCategory).toBe('Payment');
    expect(data.SaleToPOIRequest.PaymentRequest.SaleData.SaleTransactionID.TransactionID).toBe(
      'uuid1--7',
    );
    expect(data.SaleToPOIRequest.PaymentRequest.PaymentTransaction.AmountsReq).toEqual({
      Currency: 'USD',
      RequestedAmount: 1.98,
    });
  });

  test('builds reversal request data', () => {
    const data = buildReversalRequestData({
      saleId: 'Shop (ID: 1)',
      serviceId: '123',
      poiid: 'P400Plus-1',
      orderUuid: 'uuid1',
      sessionId: 7,
      timestamp: '2026-01-01T00:00:00Z',
      currencyName: 'USD',
      amount: -1.98,
      refundTransactionId: 'orig-tx',
      refundTransactionTimestamp: 'ts',
    }) as any;
    expect(data.SaleToPOIRequest.MessageHeader.MessageCategory).toBe('Reversal');
    expect(data.SaleToPOIRequest.ReversalRequest.ReversedAmount).toBe(1.98);
    expect(
      data.SaleToPOIRequest.ReversalRequest.OriginalPOITransaction.POITransactionID.TransactionID,
    ).toBe('orig-tx');
    expect(data.SaleToPOIRequest.ReversalRequest.SaleData.SaleToAcquirerData).toBe('currency=USD');
  });

  test('builds cancel and status request data', () => {
    const cancel = buildCancelRequestData({
      saleId: 'S',
      serviceId: '2',
      poiid: 'P',
      previousServiceId: '1',
    }) as any;
    expect(cancel.SaleToPOIRequest.MessageHeader.MessageCategory).toBe('Abort');
    expect(cancel.SaleToPOIRequest.AbortRequest.MessageReference.ServiceID).toBe('1');

    const status = buildPaymentStatusRequestData({
      saleId: 'S',
      serviceId: '2',
      poiid: 'P',
      paymentServiceId: '1',
      isRefund: true,
    }) as any;
    expect(status.SaleToPOIRequest.MessageHeader.MessageCategory).toBe('TransactionStatus');
    expect(status.SaleToPOIRequest.TransactionStatusRequest.MessageReference.MessageCategory).toBe(
      'Reversal',
    );
  });

  test('payment success and line matching decisions', () => {
    expect(
      isPaymentSuccessful({
        headerServiceId: '1',
        lineTerminalServiceId: '1',
        responseResult: 'Success',
      }),
    ).toBe(true);
    expect(
      isPaymentSuccessful({
        headerServiceId: '1',
        lineTerminalServiceId: '2',
        responseResult: 'Success',
      }),
    ).toBe(false);
    expect(
      isPaymentSuccessful({
        headerServiceId: '1',
        lineTerminalServiceId: '1',
        responseResult: 'Failure',
      }),
    ).toBe(false);

    expect(
      canMatchAdyenPaymentLine({
        headerPoiid: 'P1',
        terminalIdentifier: 'P1',
        transactionId: 'uuid--9',
      }),
    ).toEqual({ orderUuid: 'uuid' });
    expect(
      canMatchAdyenPaymentLine({
        headerPoiid: 'P2',
        terminalIdentifier: 'P1',
        transactionId: 'uuid--9',
      }),
    ).toBeNull();
    expect(
      canMatchAdyenPaymentLine({
        headerPoiid: 'P1',
        terminalIdentifier: 'P1',
        transactionId: 'bad',
      }),
    ).toBeNull();
  });

  test('response field and deterministic service id', () => {
    expect(paymentResponseField({ PaymentResponse: {} })).toBe('PaymentResponse');
    expect(paymentResponseField({ ReversalResponse: {} })).toBe('ReversalResponse');
    expect(paymentResponseField({})).toBeNull();
    expect(nextServiceIdFromRandom(0)).toBe(1);
    expect(nextServiceIdFromRandom(0.9999999)).toBe(10_000_000);
  });
});
